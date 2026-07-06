/* ============================================================
   COMPONENTS
   Small reusable render functions shared by admin/invigilator/
   student screens, so markup and status logic live in one place.
   ============================================================ */
App.Components = (function(){
  const esc = App.Utils.esc;

  function stampClass(status){
    return {
      'Pending':'stamp-pending', 'Under Review':'stamp-review',
      'Resolved':'stamp-resolved', 'Dismissed':'stamp-dismissed',
      'Scheduled':'stamp-scheduled', 'Ongoing':'stamp-ongoing', 'Completed':'stamp-completed',
      'Draft':'stamp-dismissed', 'Published':'stamp-resolved',
      'Active':'stamp-resolved', 'Disabled':'stamp-dismissed'
    }[status] || 'stamp-pending';
  }
  function stamp(status){
    return '<span class="stamp ' + stampClass(status) + '">' + esc(status) + '</span>';
  }
  function sevClass(sev){ return {'High':'sev-high','Medium':'sev-medium','Low':'sev-low'}[sev] || ''; }
  function sevPill(sev){ return '<span class="pill ' + sevClass(sev) + '">' + esc(sev) + '</span>'; }

  function statCard(label, value, sub, accent){
    return '<div class="stat-card ' + (accent ? 'accent-' + accent : '') + '">' +
      '<div class="lbl">' + esc(label) + '</div>' +
      '<div class="num">' + esc(value) + '</div>' +
      (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') +
      '</div>';
  }

  function panelHead(title, desc, rightHtml){
    return '<div class="panel-head"><div><h3>' + esc(title) + '</h3>' +
      (desc ? '<div class="desc">' + esc(desc) + '</div>' : '') + '</div>' +
      (rightHtml || '') + '</div>';
  }

  function table(headers, rowsHtml, emptyMessage){
    const body = rowsHtml && rowsHtml.length ? rowsHtml.join('') : App.Utils.emptyRow(headers.length, emptyMessage || 'No records found.');
    return '<table><thead><tr>' + headers.map(h=>'<th>'+esc(h)+'</th>').join('') + '</tr></thead><tbody>' + body + '</tbody></table>';
  }

  function severityBars(cases){
    const total = cases.length || 1;
    const levels = [ {k:'High', color:'var(--red)'}, {k:'Medium', color:'var(--amber)'}, {k:'Low', color:'var(--green)'} ];
    return '<div class="sev-bars">' + levels.map(l=>{
      const count = cases.filter(c=>c.severity===l.k).length;
      const pct = Math.round((count/total)*100);
      return '<div class="sev-row"><div class="lbl"><span>' + l.k + ' severity</span><span>' + count + ' case' + (count===1?'':'s') + ' · ' + pct + '%</span></div>' +
        '<div class="sev-track"><div class="sev-fill" style="width:' + pct + '%; background:' + l.color + ';"></div></div></div>';
    }).join('') + '</div>';
  }

  function confirmAndRun(message, fn){
    if(App.Utils.confirmAction(message)) fn();
  }

  /* ---- shared modal (small centred dialog, used for all "add/edit X" forms) ---- */
  function showModal(title, bodyHtml, footHtml){
    document.getElementById('modal-title').innerText = title;
    document.getElementById('modal-body').innerHTML = bodyHtml;
    document.getElementById('modal-foot').innerHTML = footHtml;
    App.Utils.openOverlay('generic-modal-overlay');
  }
  function closeModal(){
    App.Utils.closeOverlay('generic-modal-overlay');
  }

  /* ---- shared drawer (right-side panel, used for case/exam detail views) ---- */
  function showDrawer(html){
    document.getElementById('drawer-content').innerHTML = html;
    App.Utils.openOverlay('generic-drawer-overlay');
  }
  function closeDrawer(){
    App.Utils.closeOverlay('generic-drawer-overlay');
  }

  return { stamp, stampClass, sevPill, sevClass, statCard, panelHead, table, severityBars, confirmAndRun, showModal, closeModal, showDrawer, closeDrawer };
})();
