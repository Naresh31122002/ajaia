import { describe, expect, it } from 'vitest';
import { fileName, toHtmlFile, toMarkdown } from '../client/src/export.js';

const html =
  '<h1>Plan</h1><p>This is <strong>bold</strong>, <em>italic</em>, <u>underlined</u> and <s>struck</s>.</p>' +
  '<ul><li><p>One</p></li><li><p>Two</p></li></ul><ol><li><p>First</p></li></ol><blockquote><p>Quote</p></blockquote>';

describe('export', () => {
  it('converts document HTML to Markdown, keeping formatting and structure', () => {
    const md = toMarkdown('Launch plan', html);
    expect(md.startsWith('# Launch plan\n\n# Plan\n')).toBe(true);
    expect(md).toContain('This is **bold**, _italic_, underlined and ~~struck~~.');
    expect(md).toMatch(/^-\s+One$/m);
    expect(md).toMatch(/^-\s+Two$/m);
    expect(md).toMatch(/^1\.\s+First$/m);
    expect(md).toContain('> Quote');
  });

  it('builds a standalone HTML file with an escaped title', () => {
    const out = toHtmlFile('A <b>"risky"</b> title', '<p>Hi</p>');
    expect(out).toContain('<title>A &lt;b&gt;&quot;risky&quot;&lt;/b&gt; title</title>');
    expect(out).toContain('<p>Hi</p>');
  });

  it('makes safe file names from titles', () => {
    expect(fileName('Q1 plan: draft/2', 'md')).toBe('Q1 plan - draft-2.md');
    expect(fileName('  ', 'html')).toBe('document.html');
    expect(fileName('', 'md')).toBe('Untitled document.md');
  });
});
