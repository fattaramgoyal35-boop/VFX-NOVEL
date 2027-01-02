/* VFX NOVEL: एड कमाई, इनाम भुगतान और UTR */
(() => {
  const page = document.getElementById('page-earnings');
  if (!page) return;
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const rs = (n) => '₹' + Number(n || 0).toFixed(2).replace(/\.00$/, '');
  const box = document.createElement('div');
  page.appendChild(box);

  async function call(fn, args) {
    const { data, error } = await window.sb.rpc(fn, args);
    if (error) throw error;
    return data;
  }
  const act = async (fn, args) => {
    try { await call(fn, args); await render(); } catch (e) { alert('सेव नहीं हुआ: ' + e.message); }
  };

  // एड दिखने पर एड वाला कोड यह बुलाए: window.vfxAdShown(कहानीID)
  window.vfxAdShown = (storyId) => {
    let key = localStorage.getItem('vfx_guest_viewer_id');
    if (!key) { key = 'g_' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('vfx_guest_viewer_id', key); }
    window.sb?.rpc('vfx_record_ad', { p_story_id: String(storyId), p_viewer_key: key }).then(() => {});
  };

  async function render() {
    const d = await call('vfx_money_summary');
    if (!d) { box.innerHTML = ''; return; }
    let html = '';
    // प्रतियोगिता इनाम: घोषणा होते ही, मोनेटाइजेशन ज़रूरी नहीं
    if (d.prizes.length) {
      html += '<div class="card"><h3>🏆 मेरे प्रतियोगिता इनाम</h3>' + d.prizes.map((p, i) => `<p><b>${esc(p.title)}</b> · ${esc(p.cash || 'इनाम')}<br>${p.utr ? `✅ भुगतान हो गया · UTR: <b>${esc(p.utr)}</b>` : `<input data-upi="${i}" placeholder="आपकी UPI ID" value="${esc(p.upi || '')}"><button type="button" class="btn sm" data-prize="${i}">UPI भेजें</button>`}</p>`).join('') + '</div>';
    }
    // एड कमाई: सिर्फ़ मोनेटाइज होने के बाद
    if (d.monetized) {
      const due = d.share - d.paid;
      html += `<div class="card"><h3>💰 एड कमाई</h3>
        <p>आपकी कहानियों से कुल कमाई: <b>${rs(d.gross)}</b><br>आपका हिस्सा (60%): <b style="font-size:22px">${rs(d.share)}</b></p>
        <p>मिल चुका: ${rs(d.paid)}<br>बकाया: <b>${rs(due)}</b></p>
        <p class="muted">बकाया ₹100 होने पर UPI से भुगतान होगा।</p>
        <input data-myupi placeholder="आपकी UPI ID" value="${esc(d.upi || '')}"><button type="button" class="btn sm" data-saveupi>UPI सेव करें</button>
        ${d.history.map((h) => `<p class="muted">${rs(h.amount)} · UTR ${esc(h.utr)}</p>`).join('')}</div>`;
    }
    if (d.admin) {
      const a = d.admin;
      html += `<div class="card"><h3>🔐 एडमिन: भुगतान</h3>
        <h4>महीने की एड रकम</h4><input type="month" data-month><input type="number" min="0" data-revenue placeholder="एड से मिली कुल रकम ₹"><button type="button" class="btn sm primary" data-settle>बाँटें</button>
        <h4>मोनेटाइजेशन आवेदन</h4>${a.applications.map((x, i) => `<p>${esc(x.name)} <button type="button" class="btn sm" data-approve="${i}">मंज़ूर</button> <button type="button" class="btn sm" data-reject="${i}">नामंज़ूर</button></p>`).join('') || '<p class="muted">कोई नया आवेदन नहीं।</p>'}
        <h4>लेखकों का बकाया (₹100+)</h4>${a.dues.map((x, i) => `<p>${esc(x.name)} · <b>${rs(x.due)}</b><br>UPI: ${esc(x.upi || 'अभी नहीं दी')}<br>${x.upi ? `<input data-utr="${i}" placeholder="UTR"><button type="button" class="btn sm" data-pay="${i}">भुगतान दर्ज करें</button>` : ''}</p>`).join('') || '<p class="muted">किसी का ₹100 बकाया नहीं।</p>'}
        <h4>प्रतियोगिता भुगतान</h4>${a.prizes.map((x, i) => `<p>${esc(x.name)} · ${esc(x.cash)}<br>UPI: ${esc(x.upi || 'अभी नहीं दी')}<br><input data-putr="${i}" placeholder="UTR"><button type="button" class="btn sm" data-prizepay="${i}">भुगतान दर्ज करें</button></p>`).join('') || '<p class="muted">कोई भुगतान बाकी नहीं।</p>'}</div>`;
    }
    box.innerHTML = html;
    box.onclick = (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      const t = b.dataset, val = (s) => box.querySelector(s)?.value.trim() || '';
      if (t.prize) { const p = d.prizes[t.prize]; act('vfx_prize_upi', { p_contest: p.contest_id, p_story: p.story_id, p_upi: val(`[data-upi="${t.prize}"]`) }); }
      else if ('saveupi' in t) act('vfx_save_upi', { p_upi: val('[data-myupi]') });
      else if ('settle' in t) {
        const month = val('[data-month]'), amount = Number(val('[data-revenue]'));
        if (month && amount >= 0 && confirm(`${month} के लिए ₹${amount} बाँटें?`)) act('vfx_settle_month', { p_month: month, p_revenue: amount });
      } else if (t.approve || t.reject) act('vfx_decide', { p_user: d.admin.applications[t.approve || t.reject].user_id, p_ok: !!t.approve });
      else if (t.pay) { const x = d.admin.dues[t.pay]; act('vfx_pay_author', { p_author: x.author_id, p_amount: x.due, p_utr: val(`[data-utr="${t.pay}"]`) }); }
      else if (t.prizepay) { const x = d.admin.prizes[t.prizepay]; act('vfx_pay_prize', { p_contest: x.contest_id, p_story: x.story_id, p_utr: val(`[data-putr="${t.prizepay}"]`) }); }
    };
  }

  new MutationObserver(() => { if (page.classList.contains('active')) render().catch((e) => console.warn('earnings', e)); })
    .observe(page, { attributes: true, attributeFilter: ['class'] });
})();
