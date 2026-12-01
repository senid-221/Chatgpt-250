import { describe, expect, it } from 'node:test';
import assert from 'node:assert/strict';
import { getAllSiteTemplates, getSiteTemplate, listSiteTemplates } from './site-templates';

describe('Hoziana website starter templates', () => {
  it('provides six unique, complete editable starter projects', () => {
    const templates = getAllSiteTemplates();
    assert.equal(templates.length, 6);
    assert.equal(new Set(templates.map((item) => item.id)).size, templates.length);
    for (const template of templates) {
      assert.ok(template.name.length > 0);
      assert.ok(template.html.includes('<'));
      assert.ok(template.css.length > 0);
      assert.ok(template.js.length > 0);
    }
  });

  it('returns metadata without exposing source files in the summary catalog', () => {
    const summaries = listSiteTemplates();
    assert.equal(summaries.length, 6);
    assert.equal('html' in summaries[0], false);
    assert.equal(getSiteTemplate('business-landing')?.name, 'Business Landing');
    assert.equal(getSiteTemplate('unknown-template'), null);
  });
});
