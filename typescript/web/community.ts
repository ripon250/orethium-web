type Ticket = {id:string;kind:string;alias:string;focus:string;title:string;details:string;testerId:string;
  status:string;moves:string[];created:number;severity:string;bounty:string;amountOTH:string;milestone:string;
  rollback:string;height:number;version:string;
  history:{by:string;at:number;status:string;severity?:string;bounty?:string;note:string}[]};
type Community = Record<keyof typeof views,Ticket[]> & {revision:number;network:string};
import type * as M from './models.js';
import { find, findAll, textFields } from './dom.js';
const views = {
  testers: [
    'users',
    'Testers',
    'tester',
    'Add tester',
    'Start a local roster',
    'Add a short alias and a testing focus. Use two distinct aliases to try the review workflow.',
  ],
  findings: [
    'scan-search',
    'Findings',
    'finding',
    'Report finding',
    'No findings logged',
    'Describe what happened and how to reproduce it. A second alias can triage severity and bounty eligibility.',
  ],
  grants: [
    'coins',
    'Grants',
    'grant',
    'Draft grant',
    'No grant drafts',
    'Define one measurable milestone and a proposed test budget. Saving a draft moves no OTH.',
  ],
  upgrades: [
    'blocks',
    'Upgrades',
    'upgrade',
    'Draft upgrade',
    'No upgrade drafts',
    'Record a target version, activation height and rollback plan. Saving a draft cannot change the network.',
  ],
};
const levels = ['low', 'medium', 'high', 'critical'];
const names: Record<string,string> = {
  reported: 'Reported',
  triaged: 'Triaged',
  retest: 'Retest',
  resolved: 'Resolved',
  declined: 'Declined',
  review: 'In review',
  changes: 'Changes requested',
  recommended: 'Recommended',
  draft: 'Draft',
};
const date = (t: number) =>
  new Date(t).toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
let lastTab:keyof typeof views = 'testers';

export function communityPage({ head, icon }: M.UI<'head'|'icon'>) {
  return `<div class="community-page">
    ${head(
      'Community testnet · Local only',
      'Review desk',
      'Log test runs, triage findings and prepare proposals for this node. All aliases are unverified. No payouts or deployments.',
    )}
    <div class="cm-bar">
      <div>${icon('database', 17)}<span id="community-state" role="status">Loading local records</span></div>
      <div><button type="button" data-community-refresh>${icon('refresh-cw', 16)}Refresh</button>
      <button type="button" data-community-export disabled>${icon('download', 16)}Export JSON</button></div>
    </div>
    <nav id="community-tabs" aria-label="Record types"></nav>
    <div class="cm-grid">
      <section class="panel" id="community-editor"></section>
      <section class="panel" id="community-queue"></section>
    </div>
    <p class="cm-note">${icon('lock', 15)}Anyone with access to this node can read and update the log. Keep private keys, personal details and sensitive security evidence out of reports.</p>
  </div>`;
}

export async function mountCommunity({ rpc, notify, fail, downloadJson, esc, icon }: M.UI<'rpc'|'notify'|'fail'|'downloadJson'|'esc'|'icon'>) {
  const root = find(document, '.community-page', HTMLElement)!;
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = 'true';
  const get = (selector: string) => root.querySelector<HTMLElement>(selector)!;
  let data: Community,
    tab:keyof typeof views = lastTab,
    editing = '',
    busy = false,
    page = 0;
  const drafts = new Map();
  const findEntry = (id: string) => data[tab].find((item) => item.id === id);
  const author = (id: string) => data.testers.find((t) => t.id === id)?.alias || id;
  const button = (text: string, glyph: string, extra: string, cls = 'btn') =>
    `<button type="button" class="${cls}" ${extra}>${icon(glyph, 16)}${text}</button>`;
  const send = (text: string) =>
    `<button type="submit" class="btn primary">${text}${icon('arrow-right', 16)}</button>`;
  const input = (name: string, label: string, placeholder: string, max: number, opts = '') =>
    `<label>${label}<input name="${name}" placeholder="${placeholder}" maxlength="${max}" required ${opts}></label>`;
  const area = (name: string, label: string, placeholder: string, max: number) =>
    `<label>${label}<textarea name="${name}" rows="3" placeholder="${placeholder}" maxlength="${max}" required></textarea></label>`;
  const choice = (name:string, label:string, options: (string|string[])[], active?:string) =>
    `<label>${label}<select name="${name}" required>${options
      .map((opt) => {
        const [value, text] = Array.isArray(opt) ? opt : [opt, names[opt] || opt];
        return `<option value="${esc(value)}" ${active === value ? 'selected' : ''}>${esc(text)}</option>`;
      })
      .join('')}</select></label>`;
  const aliases = (excluding?:string) =>
    data.testers.filter((t) => t.id !== excluding).map((t) => [t.id, t.alias]);
  const empty = (glyph: string, title: string, body: string) =>
    `<div class="cm-empty"><span>${icon(glyph, 30)}</span><h3>${title}</h3><p>${body}</p></div>`;
  function editor() {
    const [glyph, , op, title] = views[tab];
    const edit = editing && findEntry(editing);
    let body = '';
    if (tab === 'testers') {
      body =
        input('alias', 'Local alias', 'e.g. Orbit 01', 32, 'minlength="2"') +
        choice('focus', 'Testing focus', [
          'wallet',
          'network',
          'contracts',
          'apps',
          ['review', 'Review & triage'],
        ]);
    } else if (!data.testers.length) {
      return `<h2>${icon('user-round', 20)}Tester needed</h2><p>Register a local alias before recording work.</p>${button('Add tester', 'plus', 'data-community-tab="testers"', 'btn primary')}`;
    } else {
      body =
        (edit ? '' : choice('testerId', op === 'finding' ? 'Reported by' : 'Author', aliases())) +
        input(
          'title',
          'Title',
          op === 'finding' ? 'What went wrong?' : 'What should change?',
          90,
          'minlength="3"',
        );
      if (op === 'finding') body += choice('severity', 'Initial severity', levels, 'medium');
      if (op === 'grant')
        body +=
          input(
            'amountOTH',
            'Proposed test OTH · 1 to 1,000',
            '250',
            4,
            'type="number" step="1" min="1" max="1000"',
          ) + input('milestone', 'Milestone', 'What can the reviewer verify?', 180);
      if (op === 'upgrade')
        body +=
          `<div class="cm-pair">${input('version', 'Version', '0.11.0', 17)}${input('height', 'Target height', '1,000', 16, 'type="number" step="1" min="1"')}</div>` +
          area('rollback', 'Rollback plan', 'How would you restore the prior version?', 320);
      body += area(
        'details',
        op === 'finding' ? 'Reproduction & impact' : 'Rationale',
        op === 'finding'
          ? 'Steps, expected result and observed result'
          : 'Describe the change and how to verify it',
        1400,
      );
    }
    return `<h2>${icon(glyph, 20)}${edit ? 'Edit ' + esc(edit.id) : title}</h2>
      <form id="community-form" autocomplete="off">${body}<div class="cm-actions">${send(edit ? 'Save revision' : title)}
      ${edit ? button('Cancel', 'arrow-left', 'data-community-cancel') : ''}</div></form>`;
  }
  function review(item: Ticket) {
    const controls = [];
    if (item.kind !== 'finding' && ['draft', 'changes'].includes(item.status))
      controls.push(button('Edit draft', 'file-text', `data-community-edit="${esc(item.id)}"`));
    if (!item.moves.length)
      return controls.join('') + '<p class="hint">Revise the draft to start another review.</p>';
    if (data.testers.length < 2)
      return (
        controls.join('') +
        '<p class="hint">Add a second tester alias to record a review.</p>' +
        button('Add tester', 'plus', 'data-community-tab="testers"')
      );
    const extra =
      item.kind === 'finding'
        ? `<div class="cm-pair">${choice('severity', 'Severity', levels, item.severity)}
      ${choice('bounty', 'Bounty review', ['pending', 'candidate', 'ineligible'], item.bounty)}</div>`
        : '';
    return (
      controls.join('') +
      `<details class="cm-review">
      <summary>${icon('list-filter', 16)}Record review ${icon('chevron-down', 16)}</summary>
      <form data-community-review="${esc(item.id)}" autocomplete="off">
        <div class="cm-pair">${choice('reviewerId', 'Reviewer', aliases(item.testerId))}${choice('status', 'Next step', item.moves)}</div>
        ${extra}${area('note', 'Review note', 'Explain the decision or retest result', 420)}
        ${send('Save review')}
      </form></details>`
    );
  }
  function record(item: Ticket) {
    if (item.kind === 'tester')
      return `<article class="cm-alias"><div>${icon('user-round', 18)}<b>${esc(item.alias)}</b></div>
        <small>${esc(item.focus)} · ${esc(item.id)}</small></article>`;
    const context =
      item.kind === 'finding'
        ? `<span class="cm-level cm-${esc(item.severity)}">${esc(item.severity)}</span> Bounty · ${esc(item.bounty)}`
        : item.kind === 'grant'
          ? `${esc(item.amountOTH)} test OTH · ${esc(item.milestone)}`
          : `V${esc(item.version)} · Block ${esc(item.height)}<p>Rollback · ${esc(item.rollback)}</p>`;
    const history = item.history
      .map(
        (e) => `<li><b>${esc(author(e.by))}</b> · ${esc(names[e.status])} · ${date(e.at)}
      ${e.severity ? ' · ' + esc(e.severity) + ' · ' + esc(e.bounty) : ''}<p>${esc(e.note)}</p></li>`,
      )
      .join('');
    return `<article class="cm-ticket" data-community-record="${esc(item.id)}">
      <div class="cm-meta"><small>${esc(item.id)} · ${esc(author(item.testerId))} · ${date(item.created)}</small>
        <span>${esc(names[item.status])}</span></div><h3>${esc(item.title)}</h3>
      <div class="cm-context">${context}</div><p>${esc(item.details)}</p>
      ${history ? `<details class="cm-history"><summary>${icon('history', 16)}History · ${item.history.length}</summary><ol>${history}</ol></details>` : ''}
      ${review(item)}</article>`;
  }
  function queue() {
    const [glyph, label, , , emptyTitle, description] = views[tab];
    const records = data[tab],
      pages = Math.ceil(records.length / 8);
    const filters =
      tab === 'findings'
        ? `<small>${records.filter((r) => !['declined', 'resolved'].includes(r.status)).length} open</small>`
        : '';
    get('#community-queue').innerHTML =
      `<div class="cm-meta"><h2>${icon(glyph, 20)}${label}</h2>${filters}</div>
      <div id="community-list">${
        records.length
          ? records
              .slice(page * 8, page * 8 + 8)
              .map(record)
              .join('')
          : empty(glyph, emptyTitle, description)
      }</div>
      ${
        pages > 1
          ? `<div class="cm-actions">${button('Previous', 'chevron-left', 'data-community-page="-1" ' + (!page ? 'disabled' : ''))}
        ${page + 1} / ${pages} ${button('Next', 'chevron-right', 'data-community-page="1" ' + (page + 1 >= pages ? 'disabled' : ''))}</div>`
          : ''
      }`;
  }
  function remember() {
    const form = get('#community-form') as HTMLFormElement;
    if (form && !editing) drafts.set(tab, textFields(form));
  }
  function paint() {
    get('#community-state').textContent =
      'Single host · Revision ' + data.revision + ' · ' + data.network.slice(0, 8);
    get('#community-tabs').innerHTML = Object.entries(views)
      .map(
        ([key, [glyph, label]]) =>
          `<button type="button" data-community-tab="${key}" aria-pressed="${key === tab}">${icon(glyph, 20)}<span>${label}</span><b>${data[key as keyof typeof views].length}</b></button>`,
      )
      .join('');
    get('#community-editor').innerHTML = editor();
    const values = (editing ? findEntry(editing) : drafts.get(tab)) || {};
    for (const field of find(root,'#community-form',HTMLFormElement)?.elements || []) {
      if ((field instanceof HTMLInputElement||field instanceof HTMLTextAreaElement||field instanceof HTMLSelectElement) && field.name && Object.hasOwn(values, field.name)) field.value = values[field.name];
    }
    queue();
  }
  async function update(payload?:{op:string;[key:string]:unknown}) {
    if (busy) return;
    busy = true;
    root.setAttribute('aria-busy', 'true');
    findAll(root, 'button:not(:disabled)', HTMLButtonElement).forEach((b) => {
      b.disabled = true;
      b.dataset.cmBusy = '';
    });
    try {
      const next = await rpc('community', payload);
      if (!root.isConnected) return;
      if (data?.network !== next.network) drafts.clear();
      if (payload && !['review', 'revise'].includes(payload.op)) drafts.delete(tab);
      data = next;
      editing = '';
      page = 0;
      paint();
      if (payload) notify('Saved to this node');
    } catch (error) {
      if (!root.isConnected) return;
      if (!data) get('#community-state').textContent = 'Log unavailable · Retry refresh';
      fail(error);
    } finally {
      busy = false;
      root.removeAttribute('aria-busy');
      findAll(root, '[data-cm-busy]', HTMLButtonElement).forEach((b) => {
        b.disabled = false;
        delete b.dataset.cmBusy;
      });
      find(root,'[data-community-export]',HTMLButtonElement)!.disabled = !data;
    }
  }
  root.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const b = e.target.closest('button');
    if (!b) return;
    e.stopPropagation();
    if (busy || b.disabled || b.type === 'submit') return;
    const d = b.dataset;
    if ('communityExport' in d) {
      downloadJson('Orethium-community-' + data.network.slice(0, 8) + '-r' + data.revision + '.json', {
        format: 'OTH-COMMUNITY-1',
        exportedAt: new Date().toISOString(),
        ...data,
      });
      return;
    }
    remember();
    if ('communityRefresh' in d) return void update();
    if (d.communityPage) {
      page += Number(d.communityPage);
      queue();
      return;
    }
    if (d.communityTab && Object.hasOwn(views,d.communityTab)) {
      lastTab = tab = d.communityTab as keyof typeof views;
      page = 0;
    }
    editing = d.communityEdit || '';
    paint();
    if (editing) get('#community-form input')?.focus();
    else get('#community-tabs [aria-pressed=true]')?.focus({ preventScroll: true });
  });
  root.addEventListener('change', (e) => {
    e.stopPropagation();
    if (e.target instanceof HTMLSelectElement && e.target.name === 'status' && e.target.value === 'declined') {
      const bounty = e.target.form?.elements.namedItem('bounty');
      if (bounty instanceof HTMLSelectElement) bounty.value = 'ineligible';
    }
  });
  root.addEventListener('input', (e) => e.stopPropagation());
  root.addEventListener('submit', (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (busy || !data) return;
    const form = e.target;
    if (!(form instanceof HTMLFormElement)) return;
    const id = form.dataset.communityReview;
    /** @type {Record<string,string | number>} */
    const fields:Record<string,string|number> = textFields(form);
    for (const key of ['height', 'amountOTH']) if (key in fields) fields[key] = Number(fields[key]);
    const action = id
      ? { op: 'review', id }
      : editing
        ? { op: 'revise', id: editing }
        : { op: views[tab][2] };
    if (id) remember();
    void update({ network: data.network, revision: data.revision, ...action, ...fields });
  });
  await update();
}
