/* Illustrated AI coach with optional local read-aloud and browser speech recognition. */
window.Solo = (() => {
  let devices = null, questionText = '', recognition = null, dictationActive = false;
  let generation = 0, dictationBase = '', dictationFinal = '';
  const el = id => document.getElementById(id);
  function state(text) { if (el('coachStatus')) el('coachStatus').textContent = text; }
  function profile(user) {
    const name = (user?.first_name || user?.name || '').trim();
    el('soloInitial').textContent = Array.from(name)[0]?.toLocaleUpperCase() || '?';
  }
  function cancelVoice() { window.speechSynthesis?.cancel(); el('aiCoach')?.classList.remove('speaking'); }
  function setDictationButton(active) {
    const button=el('soloDictate');
    if(button){button.setAttribute('aria-pressed',String(active));button.setAttribute('aria-label',active?'Stop speech to text':'Start speech to text');}
    if(el('soloDictateLabel'))el('soloDictateLabel').textContent=active?'Stop dictation':'Dictate answer';
  }
  function stopDictation() {
    generation++;
    if(dictationActive){dictationActive=false;try{recognition?.stop();}catch{}}
    setDictationButton(false);
  }
  function reset() {
    stopDictation();questionText='';cancelVoice();
    if(el('readQuestion'))el('readQuestion').disabled=true;
    if(el('soloAudioStatus'))el('soloAudioStatus').textContent='';
    state('Ready when you are.');
  }
  function question(text) {
    stopDictation();questionText=text;cancelVoice();
    if(el('soloAudioStatus'))el('soloAudioStatus').textContent='';
    el('readQuestion').disabled=false;state('Your question is ready. Take your time.');
  }
  function complete() { reset();state('Practice complete. Your report is ready.'); }
  function stopMedia() { stopDictation();devices?.stop();cancelVoice(); }

  function startDictation() {
    if(dictationActive){recognition?.stop();return;}
    if(!el('soloAudioConsent').checked){el('soloAudioStatus').textContent='Please give consent before using speech to text.';return;}
    const SpeechRecognition=window.SpeechRecognition||window.webkitSpeechRecognition;
    if(!SpeechRecognition){el('soloAudioStatus').textContent='Speech to text is unavailable in this browser. Try the latest Chrome or Edge, or type your answer.';return;}

    try {
      const ticket=++generation, engine=new SpeechRecognition();
      recognition=engine;dictationActive=true;dictationBase=el('answerText').value.trimEnd();dictationFinal='';
      cancelVoice();engine.lang=navigator.language||'en-US';engine.continuous=true;engine.interimResults=true;
      setDictationButton(true);
      el('soloAudioStatus').textContent='Listening… Speak your answer. Recognized text will appear here.';
      let recognitionError='';
      engine.onresult=event=>{
        if(ticket!==generation)return;
        let interim='';
        for(let i=event.resultIndex;i<event.results.length;i++){
          const text=event.results[i][0].transcript;
          if(event.results[i].isFinal)dictationFinal+=text;
          else interim+=text;
        }
        const spoken=(dictationFinal+interim).trim();
        el('answerText').value=[dictationBase,spoken].filter(Boolean).join(dictationBase&&spoken?' ':'');
      };
      engine.onerror=event=>{
        if(ticket!==generation)return;
        const messages={
          'not-allowed':'Allow microphone access in your browser to use dictation.',
          'service-not-allowed':'The browser speech service is unavailable. You can type your answer.',
          'network':'The browser speech service needs a network connection. You can type your answer.'
        };
        recognitionError=messages[event.error]||`Speech recognition stopped (${event.error}). You can continue typing.`;
        el('soloAudioStatus').textContent=recognitionError;
      };
      engine.onend=()=>{
        if(ticket!==generation)return;
        dictationActive=false;setDictationButton(false);
        if(recognitionError)el('soloAudioStatus').textContent=recognitionError;
        else if(dictationFinal.trim())el('soloAudioStatus').textContent='Dictation ready. Review or edit the text, then submit your answer.';
        else el('soloAudioStatus').textContent='Dictation stopped. You can type your answer or start dictation again.';
      };
      engine.start();
    } catch(error) {
      dictationActive=false;setDictationButton(false);
      el('soloAudioStatus').textContent=`Could not start dictation: ${error.message}`;
    }
  }

  function bind() {
    devices=DeviceMedia.create(el('soloVideo'),el('soloMediaStatus'),stream=>{
      const camera=stream?.getVideoTracks().some(t=>t.enabled&&t.readyState==='live');
      const mic=stream?.getAudioTracks().some(t=>t.enabled&&t.readyState==='live');
      el('soloVideoPlaceholder').classList.toggle('hidden',!!camera);
      for(const [id,enabled,label] of [['soloCamera',camera,camera?'Turn camera off':'Enable camera'],['soloMic',mic,mic?'Mute microphone':'Enable microphone']]){
        el(id).setAttribute('aria-label',label);el(id).title=label;el(id).setAttribute('aria-pressed',String(!!enabled));
      }
    });
    const safe=(id,fn)=>async()=>{
      el(id).disabled=true;
      try{await fn();}catch(error){el('soloMediaStatus').textContent=error.message;toast(error.message,true);}
      finally{el(id).disabled=false;}
    };
    el('soloCamera').onclick=safe('soloCamera',()=>devices.toggle('video'));
    el('soloMic').onclick=safe('soloMic',()=>devices.toggle('audio'));
    el('soloStopMedia').onclick=()=>{stopMedia();el('soloMediaStatus').textContent='Camera and microphone are off.';};
    el('readQuestion').onclick=()=>{
      if(!questionText)return;
      if(!window.speechSynthesis){el('voiceStatus').textContent='Read-aloud is unavailable in this browser. The question remains available as text.';return;}
      const voices=speechSynthesis.getVoices().filter(voice=>voice.localService);
      const voice=voices.find(item=>/^en/i.test(item.lang))||voices[0];
      if(!voice){el('voiceStatus').textContent='No installed local voice was found. Install a speech voice in Windows settings, or read the question on screen.';return;}
      cancelVoice();const utterance=new SpeechSynthesisUtterance(questionText);utterance.voice=voice;utterance.rate=.95;
      utterance.onstart=()=>{el('aiCoach').classList.add('speaking');state('Reading your question…');};
      utterance.onend=()=>{el('aiCoach').classList.remove('speaking');state('Your turn. Type or dictate your answer.');};
      utterance.onerror=event=>{el('aiCoach').classList.remove('speaking');if(!['canceled','interrupted'].includes(event.error))el('voiceStatus').textContent='Read-aloud could not start. You can continue using the text question.';};
      speechSynthesis.speak(utterance);el('voiceStatus').textContent='Reading with an installed local voice.';
    };
    el('soloDictate').onclick=startDictation;
    el('soloAudioConsent').addEventListener('change',()=>{
      if(!el('soloAudioConsent').checked&&dictationActive){stopDictation();el('soloAudioStatus').textContent='Dictation stopped because consent was turned off.';}
    });
    window.addEventListener('pagehide',stopMedia);
  }
  document.addEventListener('DOMContentLoaded',bind);
  return {state,reset,question,complete,stopMedia,discardRecording:stopDictation,profile};
})();
