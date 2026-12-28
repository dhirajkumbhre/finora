import { describe, expect, it } from 'vitest';
import { escapeCsvCell, toCsv } from '../src/utils/csv';

describe('CSV escaping', () => {
  it('quotes commas, quotes and newlines (RFC 4180)', () => {
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(escapeCsvCell('say "hi"')).toBe('"say ""hi"""');
    expect(escapeCsvCell('line1\nline2')).toBe('"line1\nline2"');
  });
  it('neutralises spreadsheet formulas', () => {
    expect(escapeCsvCell('=SUM(A1:A9)')).toBe("'=SUM(A1:A9)");
    expect(escapeCsvCell('+1+1')).toBe("'+1+1");
    expect(escapeCsvCell('-2+3')).toBe("'-2+3");
    expect(escapeCsvCell('@cmd')).toBe("'@cmd");
    expect(escapeCsvCell('  =1+1')).toBe("'  =1+1");
    expect(escapeCsvCell('\t=1+1')).toBe("'\t=1+1");
  });
  it('combines formula guard and quoting', () => {
    expect(escapeCsvCell('=HYPERLINK("http://x","y")')).toBe(`"'=HYPERLINK(""http://x"",""y"")"`);
  });
  it('leaves normal text and real numbers alone', () => {
    expect(escapeCsvCell('Lunch')).toBe('Lunch');
    expect(escapeCsvCell(-250)).toBe('-250');
    expect(escapeCsvCell(null)).toBe('');
  });
  it('builds CRLF separated rows', () => {
    expect(toCsv([['a', 'b'], ['1', '2']])).toBe('a,b\r\n1,2\r\n');
  });
});
