const encoder = new TextEncoder();
const decoder = new TextDecoder();
const sheetSource = {"Data dictionary":"types","Legal context":"legal","Standards":"standards"};

function makeWorkbook() {
  const sheets = Object.entries({...editableTables,...sheetSource});
  const office = "http://schemas.openxmlformats.org";
  const mainNs = office + "/spreadsheetml/2006/main";
  const relNs = office + "/officeDocument/2006/relationships";
  const packageNs = office + "/package/2006/relationships";
  const xml = value => escape(String(value ?? "").replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g,""));
  const prefix = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
  const column = i => (i > 25 ? column(Math.floor(i/26)-1) : "") + String.fromCharCode(65+(i%26));
  const files = {
    "[Content_Types].xml":'<Types xmlns="' + office + '/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets.map((_,i) => '<Override PartName="/xl/worksheets/sheet' + (i+1) +
        '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join("") + '</Types>',
    "_rels/.rels":'<Relationships xmlns="' + packageNs + '"><Relationship Id="rId1" Type="' + relNs +
      '/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    "xl/workbook.xml":'<workbook xmlns="' + mainNs + '" xmlns:r="' + relNs + '"><sheets>' +
      sheets.map(([name],i) => '<sheet name="' + xml(name) + '" sheetId="' + (i+1) + '" r:id="rId' + (i+1) + '"/>').join("") + '</sheets></workbook>',
    "xl/_rels/workbook.xml.rels":'<Relationships xmlns="' + packageNs + '">' +
      sheets.map((_,i) => '<Relationship Id="rId' + (i+1) + '" Type="' + relNs +
        '/worksheet" Target="worksheets/sheet' + (i+1) + '.xml"/>').join("") + '</Relationships>'
  };
  sheets.forEach(([sheet,key],i) => {
    const rows = [labels[sheet],...(data[key] || seed[key]).map(row => schema[sheet].map(field => row[field]))];
    const headers = labels[sheet];
    const columns = headers.map((header,j) => '<col min="' + (j+1) + '" max="' + (j+1) + '" width="' +
      Math.max(14,Math.min(42,header.length+5)) + '" customWidth="1"/>').join("");
    const cells = rows.map((row,j) => '<row r="' + (j+1) + '">' + row.map((value,k) => '<c r="' + column(k) +
      (j+1) + '" t="inlineStr"><is><t xml:space="preserve">' + xml(value) + '</t></is></c>').join("") + '</row>').join("");
    files["xl/worksheets/sheet" + (i+1) + ".xml"] = '<worksheet xmlns="' + mainNs + '">' +
      '<sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews>' +
      '<cols>' + columns + '</cols><sheetData>' + cells + '</sheetData><autoFilter ref="A1:' +
      column(headers.length-1) + rows.length + '"/></worksheet>';
  });
  return new Blob(zipFiles(Object.entries(files).map(([name,value]) => [encoder.encode(name),encoder.encode(prefix+value)])),
    {type:"application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"});
}

function zipFiles(files) {
  // ZIP store mode preserves the workbook without external dependencies.
  const chunks = [];
  const directory = [];
  let offset = 0;
  let centralSize = 0;
  const crcTable = Array.from({length:256},(_,i) => {
    for (let n=0;n<8;n++) i = i & 1 ? (i>>>1)^0xedb88320 : i>>>1;
    return i>>>0;
  });
  const put = (view,bytes,at,value) => view["setUint" + bytes](at,value,true);
  for (const [name,content] of files) {
    let crc = 0xffffffff;
    for (const byte of content) crc = (crc>>>8)^crcTable[(crc^byte)&255];
    crc = (crc^0xffffffff)>>>0;
    const local = new DataView(new ArrayBuffer(30));
    put(local,32,0,0x04034b50); put(local,16,4,20); put(local,16,12,33); put(local,32,14,crc);
    put(local,32,18,content.length); put(local,32,22,content.length); put(local,16,26,name.length);
    const central = new DataView(new ArrayBuffer(46));
    put(central,32,0,0x02014b50); put(central,16,4,20); put(central,16,6,20); put(central,16,14,33);
    put(central,32,16,crc); put(central,32,20,content.length); put(central,32,24,content.length);
    put(central,16,28,name.length); put(central,32,42,offset);
    chunks.push(local.buffer,name,content);
    directory.push(central.buffer,name);
    offset += 30+name.length+content.length;
    centralSize += 46+name.length;
  }
  const end = new DataView(new ArrayBuffer(22));
  put(end,32,0,0x06054b50); put(end,16,8,files.length); put(end,16,10,files.length);
  put(end,32,12,centralSize); put(end,32,16,offset);
  return [...chunks,...directory,end.buffer];
}

async function readWorkbook(buffer) {
  const view = new DataView(buffer);
  const bytes = new Uint8Array(buffer);
  const u16 = at => view.getUint16(at,true);
  const u32 = at => view.getUint32(at,true);
  let end = bytes.length - 22;
  const oldest = Math.max(0,end-65535);
  while (end >= oldest && (u32(end) !== 0x06054b50 || end + 22 + u16(end+20) !== bytes.length)) end--;
  if (end < oldest) throw new Error("Open an unencrypted .xlsx workbook or a toolkit JSON backup.");
  const parts = new Map();
  let at = u32(end+16);
  for (let i=0;i<u16(end+10);i++) {
    if (u32(at) !== 0x02014b50) throw new Error("Invalid Excel package.");
    const start = u32(at+42);
    const nameSize = u16(at+28);
    const offset = start + 30 + u16(start+26) + u16(start+28);
    const name = decoder.decode(bytes.subarray(at+46,at+46+nameSize));
    parts.set(name,{offset,size:u32(at+20),method:u16(at+10),unpacked:u32(at+24)});
    at += 46 + nameSize + u16(at+30) + u16(at+32);
  }
  const parse = async path => {
    const part = parts.get(path);
    if (!part || part.unpacked > 30_000_000) throw new Error("Missing or oversized workbook part " + path + ".");
    const content = bytes.subarray(part.offset,part.offset+part.size);
    let text;
    if (part.method === 0) text = decoder.decode(content);
    else if (part.method === 8) {
      text = await new Response(new Blob([content]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).text();
    } else throw new Error("Unsupported workbook compression.");
    const xml = new DOMParser().parseFromString(text,"application/xml");
    if (xml.querySelector("parsererror")) throw new Error("Invalid workbook content.");
    return xml;
  };
  const lookup = (node,name) => [...node.getElementsByTagNameNS("*",name)];
  const inlineText = node => lookup(node,"t").map(child => child.textContent).join("");
  const names = await parse("xl/workbook.xml");
  const uses1904 = ["true","1"].includes(lookup(names,"workbookPr")[0]?.getAttribute("date1904"));
  const sheetPaths = new Map(lookup(await parse("xl/_rels/workbook.xml.rels"),"Relationship")
    .map(node => [node.getAttribute("Id"),node.getAttribute("Target")]));
  const shared = parts.has("xl/sharedStrings.xml") ?
    lookup(await parse("xl/sharedStrings.xml"),"si").map(inlineText) : [];
  const extract = async (table,key) => {
    const sheet = lookup(names,"sheet").find(row => row.getAttribute("name") === table);
    if (!sheet) throw new Error("Missing worksheet " + table + ".");
    const sheetPath = sheetPaths.get(sheet.getAttribute("r:id"));
    const path = sheetPath.startsWith("/") ? sheetPath.slice(1) : "xl/" + sheetPath;
    const rows = lookup(await parse(path),"row").map(row => {
      const values = [];
      for (const cell of lookup(row,"c")) {
        const col = cell.getAttribute("r").match(/^[A-Z]+/)[0];
        const i = [...col].reduce((n,c) => n*26+c.charCodeAt(0)-64,0)-1;
        const value = lookup(cell,"v")[0]?.textContent || "";
        const type = cell.getAttribute("t");
        values[i] = type === "inlineStr" ? inlineText(cell) : type === "s" ? shared[Number(value)] : value;
      }
      return values;
    });
    const rowIndex = rows.findIndex(row => labels[table].every(label => row.includes(label)));
    if (rowIndex < 0) throw new Error("Restore the original column headings in " + table + ".");
    const columns = labels[table].map(label => rows[rowIndex].indexOf(label));
    const records = rows.slice(rowIndex+1).filter(row => columns.some(col => row[col]?.trim())).map(row =>
      Object.fromEntries(schema[table].map((field,i) => {
        let value = row[columns[i]]?.trim() || "";
        if (field === "date" && /^\d{1,5}$/.test(value)) {
          const n = Number(value) + (uses1904 ? 1462 : 0);
          value = new Date(Date.UTC(1899,11,30) + n*86400000).toISOString().slice(0,10);
        }
        return [field,value];
      })));
    return [key,records];
  };
  const sheetNames = new Set(lookup(names,"sheet").map(sheet => sheet.getAttribute("name")));
  const toRead = Object.entries(editableTables).filter(([table]) => table !== "Practice - Standard" || sheetNames.has(table));
  return Object.fromEntries(await Promise.all(toRead.map(([table,key]) => extract(table,key))));
}
