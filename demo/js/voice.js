/* Check-in+ · voice
 * Speech to text: the browser's SpeechRecognition, when it exists (Chrome, Edge).
 *   In Chrome, audio is processed by Google's speech service, so the demo asks people
 *   not to say real health details.
 * Text to speech: the browser's speechSynthesis (on the device), for "Read questions aloud".
 */
window.CHECKIN = window.CHECKIN || {};

CHECKIN.voice = (function () {
  const E = () => CHECKIN.engine;
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null;
  let finalText = '';
  let gotResult = false;

  const supported = () => !!SR;

  function listen() {
    const e = E();
    if (!SR) { e.setError('voiceUnsupported'); return; }
    stopReading();
    finalText = ''; gotResult = false;
    rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = true;
    rec.continuous = false;
    rec.onstart = () => e.setVoice('listening', '');
    rec.onresult = (ev) => {
      gotResult = true;
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const r = ev.results[i];
        if (r.isFinal) finalText += r[0].transcript; else interim += r[0].transcript;
      }
      e.setVoice('listening', (finalText + ' ' + interim).trim());
    };
    rec.onerror = (ev) => {
      if (!rec || ev.error === 'aborted') return;   // cancelled on purpose
      const map = { 'not-allowed': 'micDenied', 'service-not-allowed': 'micDenied', 'no-speech': 'noSpeech', 'audio-capture': 'noMic', network: 'voiceNetwork' };
      rec = null;
      e.setError(map[ev.error] || 'voiceFailed');
    };
    rec.onend = () => {
      if (!rec) return;           // ended by an error
      rec = null;
      const t = (finalText || E().state.ui.transcript || '').trim();
      if (!gotResult || !t) { e.setError('noSpeech'); return; }
      e.submitText(t, 'voice');
    };
    try { rec.start(); } catch (err) { e.setError('voiceFailed'); }
  }

  function stop() { if (rec) rec.stop(); }
  // Cancel: throw away what was heard. Works for the real mic and for a sample answer.
  function cancel() { if (rec) { const r = rec; rec = null; try { r.abort(); } catch (e) { /* already stopped */ } } E().cancelVoice(); }
  const active = () => !!rec;

  /* Read aloud */
  function read(text) {
    if (!('speechSynthesis' in window) || !text) return;
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.rate = E().state.settings.rate === 'slow' ? 0.8 : 1;
    u.lang = 'en-US';
    window.speechSynthesis.speak(u);
  }
  function stopReading() { if ('speechSynthesis' in window) window.speechSynthesis.cancel(); }

  return { supported, listen, stop, cancel, active, read, stopReading };
})();
