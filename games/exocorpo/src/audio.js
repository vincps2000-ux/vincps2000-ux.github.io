const frequency=midi=>440*2**((midi-69)/12);
const CHORDS=[[40,47,52,55],[36,43,48,52],[43,50,55,59],[38,45,50,54]];
const MELODY=[0,7,12,7,3,10,7,3,0,12,7,15,10,7,3,7];

export class AudioDirector {
  constructor(onError=()=>{}) {
    this.onError=onError;this.context=null;this.timer=null;this.step=0;this.next=0;this.scene='menu';this.visible=true;
    this.preferences={sound:true,music:true,musicVolume:.35};this.failed=false;
  }
  async unlock(preferences) {
    this.configure(preferences);
    if(this.failed)return;
    try{
      if(!this.context){
        const Context=globalThis.AudioContext||globalThis.webkitAudioContext;
        if(!Context)throw new Error('Web Audio is not supported.');
        this.context=new Context();
        this.musicBus=this.context.createGain();this.fxBus=this.context.createGain();
        const limiter=this.context.createDynamicsCompressor();limiter.threshold.value=-18;limiter.ratio.value=5;
        this.musicBus.connect(limiter);this.fxBus.connect(limiter);limiter.connect(this.context.destination);
        this.noiseBuffer=this.context.createBuffer(1,this.context.sampleRate*.25,this.context.sampleRate);
        const samples=this.noiseBuffer.getChannelData(0);
        for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
      }
      await this.context.resume();
      this.configure(preferences);this.updateTimer();
    }catch(error){this.fail(error);}
  }
  fail(error) {
    console.error('ExoCorpo audio:',error);this.failed=true;
    if(this.timer)clearInterval(this.timer);this.timer=null;this.onError(error);
  }
  configure(preferences) {
    this.preferences={...this.preferences,...preferences};
    if(this.context){
      const now=this.context.currentTime;
      this.musicBus.gain.setTargetAtTime(this.preferences.music?this.preferences.musicVolume*.28:0,now,.25);
      this.fxBus.gain.setTargetAtTime(this.preferences.sound?.18:0,now,.05);
      this.updateTimer();
    }
  }
  setScene(scene){this.scene=scene;}
  setVisible(visible){this.visible=visible;this.updateTimer();}
  updateTimer() {
    const shouldRun=this.context?.state==='running'&&this.preferences.music&&this.visible&&!this.failed;
    if(shouldRun&&!this.timer){
      this.next=this.context.currentTime+.06;
      this.timer=setInterval(()=>{
        try{this.schedule();}catch(error){this.fail(error);}
      },80);
      this.schedule();
    }
    if(!shouldRun&&this.timer){clearInterval(this.timer);this.timer=null;}
    if(this.musicBus&&!this.visible)this.musicBus.gain.setTargetAtTime(0,this.context.currentTime,.1);
    else if(this.musicBus)this.musicBus.gain.setTargetAtTime(this.preferences.music?this.preferences.musicVolume*.28:0,this.context.currentTime,.25);
  }
  tone(midi,time,duration,{type='triangle',gain=.2,attack=.015,filter=1800,bus=this.musicBus}={}) {
    const ctx=this.context,osc=ctx.createOscillator(),envelope=ctx.createGain(),lowpass=ctx.createBiquadFilter();
    osc.type=type;osc.frequency.setValueAtTime(frequency(midi),time);lowpass.type='lowpass';lowpass.frequency.setValueAtTime(filter,time);
    envelope.gain.setValueAtTime(0,time);envelope.gain.linearRampToValueAtTime(gain,time+attack);
    envelope.gain.exponentialRampToValueAtTime(.001,time+duration);
    osc.connect(lowpass);lowpass.connect(envelope);envelope.connect(bus);osc.start(time);osc.stop(time+duration+.03);
  }
  noise(time,duration,gain,highpass=5000,bus=this.musicBus) {
    const ctx=this.context,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),envelope=ctx.createGain();
    source.buffer=this.noiseBuffer;filter.type='highpass';filter.frequency.value=highpass;
    envelope.gain.setValueAtTime(gain,time);envelope.gain.exponentialRampToValueAtTime(.001,time+duration);
    source.connect(filter);filter.connect(envelope);envelope.connect(bus);source.start(time);source.stop(time+duration);
  }
  kick(time) {
    const ctx=this.context,osc=ctx.createOscillator(),envelope=ctx.createGain();
    osc.frequency.setValueAtTime(105,time);osc.frequency.exponentialRampToValueAtTime(35,time+.13);
    envelope.gain.setValueAtTime(.45,time);envelope.gain.exponentialRampToValueAtTime(.001,time+.2);
    osc.connect(envelope);envelope.connect(this.musicBus);osc.start(time);osc.stop(time+.22);
  }
  schedule() {
    const ctx=this.context;
    if(!ctx||ctx.state!=='running')return;
    if(this.next<ctx.currentTime)this.next=ctx.currentTime+.02;
    while(this.next<ctx.currentTime+.2) {
      const beat=this.step%16,chord=CHORDS[Math.floor(this.step/32)%CHORDS.length],combat=this.scene==='combat';
      if(beat%4===0)this.tone(chord[0],this.next,.48,{type:'sawtooth',gain:.35,filter:combat?900:450});
      if(beat%2===0)this.tone(chord[0]+24+MELODY[beat],this.next,.32,{gain:.13,filter:1400});
      if(this.step%32===0)for(const note of chord.slice(1))this.tone(note+12,this.next,5,{type:'sine',gain:.08,attack:.5,filter:900});
      if(combat&&beat%4===0)this.kick(this.next);
      if(beat%2===1)this.noise(this.next,.045,combat?.10:.035);
      if(combat&&(beat===4||beat===12))this.noise(this.next,.12,.14,1200);
      this.next+=60/(combat?112:88)/4;this.step++;
    }
  }
  fx(kind) {
    if(!this.context||!this.preferences.sound||this.failed)return;
    const now=this.context.currentTime,bus=this.fxBus;
    if(kind==='shot'){this.tone(40,now,.075,{type:'square',gain:.18,filter:1000,bus});this.noise(now,.04,.10,1800,bus);}
    else if(kind==='explosion'){this.tone(29,now,.4,{type:'sawtooth',gain:.5,filter:400,bus});this.noise(now,.24,.35,300,bus);}
    else if(kind==='emp')this.tone(84,now,.3,{type:'sine',gain:.35,filter:4000,bus});
    else if(kind==='throw')this.noise(now,.08,.08,2500,bus);
    else this.tone(kind==='bad'?43:76,now,.16,{gain:.25,bus});
  }
  stop(){if(this.timer)clearInterval(this.timer);this.timer=null;if(this.musicBus)this.musicBus.gain.setTargetAtTime(0,this.context.currentTime,.1);}
}
