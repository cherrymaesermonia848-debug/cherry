export function administratorCsv(rows: string[][]) {
  return rows.map((row) => row.map((value) => {
    const firstVisibleCharacter = value.trimStart()[0];
    const safeValue = ["=", "+", "-", "@"].includes(firstVisibleCharacter) ? `'${value}` : value;
    return `"${safeValue.replaceAll('"', '""')}"`;
  }).join(",")).join("\r\n");
}
