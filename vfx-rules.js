/* VFX NOVEL: लेखक के नियम */
(() => {
  const rules = [
    ['मौलिकता', 'अपनी लिखी रचना ही प्रकाशित करें, या लेखक की लिखित अनुमति रखें। अनुवाद और फ़ैन-फ़िक्शन में भी अनुमति ज़रूरी हो सकती है।'],
    ['वयस्क सामग्री', 'अश्लील या यौन रूप से स्पष्ट सामग्री नहीं। बच्चों से जुड़ी कोई भी यौन सामग्री पूरी तरह प्रतिबंधित है।'],
    ['हिंसा और नफ़रत', 'धर्म, जाति, लिंग या समुदाय के विरुद्ध नफ़रत, हिंसा के लिए उकसावा या आत्म-हानि को बढ़ावा नहीं।'],
    ['असली लोग', 'किसी असली व्यक्ति पर झूठे आरोप, अपमान या उसकी निजी जानकारी प्रकाशित न करें।'],
    ['शीर्षक और कवर', 'भ्रामक शीर्षक नहीं, और बिना अधिकार वाली तस्वीर कवर पर न लगाएँ।'],
    ['व्यूज़, रेटिंग, इनाम', 'नकली अकाउंट या किसी भी तरीके से आँकड़े बढ़ाने पर इनाम और कमाई रद्द हो सकती है।'],
    ['कार्रवाई', 'नियम टूटने पर रचना हटाई जा सकती है और अकाउंट निलंबित हो सकता है। गलत कार्रवाई लगे तो सहायता ईमेल पर लिखें।']
  ];
  function open() {
    const el = document.createElement('div');
    el.style.cssText = 'position:fixed;inset:0;z-index:80;background:#000a;display:flex;align-items:flex-end;justify-content:center;padding:12px';
    el.innerHTML = `<div class="card" style="width:min(560px,100%);max-height:85vh;overflow:auto;margin:0"><h3>✍️ लेखक के नियम</h3>
      <ol>${rules.map(([h, t]) => `<li style="margin-bottom:10px"><b>${h}:</b> ${t}</li>`).join('')}</ol>
      <button type="button" class="btn primary">समझ गया</button></div>`;
    el.querySelector('button').onclick = () => el.remove();
    document.body.appendChild(el);
  }
  ['page-write', 'page-profile'].forEach((id) => {
    const page = document.getElementById(id);
    if (!page) return;
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn';
    b.textContent = '✍️ लेखक के नियम';
    b.style.margin = '12px 0';
    b.onclick = open;
    page.appendChild(b);
  });
  // सभी कहानियों वाला पेज (Google और पाठकों के लिए)
  const link = document.createElement('a');
  link.href = '/s/';
  link.className = 'footlink';
  link.textContent = 'सभी कहानियाँ';
  link.style.cssText = 'display:inline-block;margin:12px 0';
  document.getElementById('page-read')?.appendChild(link);
})();
