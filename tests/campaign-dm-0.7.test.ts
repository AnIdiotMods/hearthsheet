// 0.7: the DM Screen (pins kept with the campaign, older campaigns load) and preset trackers from homebrew.
import { describe, expect, it } from 'vitest';
import { exportCampaign, importCampaign, movePin, newCampaign, newPin, normalizeCampaign } from '../src/model/campaign';
import { buildLibrary } from '../src/model/compendium';
import { blankEntry, homebrewEntries, upsertEntry, emptyHomebrewXml } from '../src/model/homebrew';
import { setChildText } from '../src/xml/xml';

describe('DM Screen', () => {
  it('loads older campaigns without a screen', () => {
    const old = { ...newCampaign('Old') } as Partial<ReturnType<typeof newCampaign>> & { id: string; name: string };
    delete old.screen;
    const c = normalizeCampaign(old);
    expect(c.screen).toEqual([]);
    expect(c.dm).toBeUndefined();
  });
  it('keeps pins and their order through export and import', () => {
    const c = { ...newCampaign('Run'), dm: true };
    c.screen = [newPin('note', 'House rules'), newPin('tracker', 'Countdown'), newPin('roll', 'Encounter', '1d20')];
    c.screen = movePin(c.screen, c.screen[2].id, -1);
    const back = importCampaign(exportCampaign(c, [])).campaign;
    expect(back.dm).toBe(true);
    expect(back.screen.map((p) => p.title)).toEqual(['House rules', 'Encounter', 'Countdown']);
    expect(back.screen[1]).toMatchObject({ kind: 'roll', expr: '1d20' });
  });
});

describe('preset trackers', () => {
  it('are homebrew entries that reach the library', () => {
    const e = blankEntry('tracker', { name: 'Comics Writing' });
    setChildText(e, 'max', '4*CHA+LVL');
    const xml = upsertEntry(emptyHomebrewXml(), e);
    expect(homebrewEntries(xml).map((x) => [x.kind, x.name])).toEqual([['tracker', 'Comics Writing']]);
    const lib = buildLibrary([{ id: 'h', fileName: 'My homebrew.xml', xml, importedAt: 0, enabled: true }]);
    expect(lib.others.filter((o) => o.el.name === 'tracker')).toHaveLength(1);
    expect(lib.warnings).toEqual([]);
  });
});
