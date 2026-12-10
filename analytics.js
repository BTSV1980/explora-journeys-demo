(() => {
 'use strict';
 const q=new URLSearchParams(location.search), surface=/\/app\//.test(location.pathname)?'app':'web',cfg=window.EXPLORA_CONFIG[surface];
 const off=q.get('tracking')==='off',forced=['control','treatment'].includes(q.get('variant'))?q.get('variant'):null;
 let uid=q.get('guest')||localStorage.getItem('explora-guest-id')||'explora-live-'+crypto.randomUUID();
 localStorage.setItem('explora-guest-id',uid);
 let sdk=false,remote=false,experiment=null,variant=forced||'control',page='home',rp=null;
 const events=[],pending=[];
 function track(name,p={}){const props={synthetic:true,dataset_version:window.EXPLORA_CONFIG.datasetVersion,data_origin:'live_demo',surface,page,experiment_variant:variant,variant_source:forced?'presentation_override':remote?'amplitude':'fallback',...p};const e={event_type:name,user_id:uid,time:Date.now(),event_properties:props};events.push(e);if(!off){if(sdk)window.amplitude.track(name,props,{insert_id:crypto.randomUUID()});else pending.push(e)}return e}
 const load=src=>new Promise((resolve,reject)=>{let s=document.createElement('script');s.src=src;s.onload=resolve;s.onerror=reject;document.head.append(s)});
 const ready=(async()=>{if(off)return;try{
  await load('https://cdn.amplitude.com/libs/analytics-browser-2.41.0-min.js.gz');
  await Promise.allSettled([load('https://cdn.amplitude.com/libs/plugin-session-replay-browser-1.37.1-min.js.gz'),load('https://cdn.amplitude.com/script/'+cfg.apiKey+'.engagement.js'),surface==='app'?load('https://unpkg.com/@amplitude/experiment-js-client@1.24.0/dist/experiment.umd.js'):load('https://cdn.amplitude.com/script/'+cfg.apiKey+'.experiment.js')]);
  let a=window.amplitude;if(window.sessionReplay){rp=window.sessionReplay.plugin({sampleRate:1,privacyConfig:{maskSelector:['input','textarea','[contenteditable=true]']}});a.add(rp)}
  if(window.engagement)a.add(window.engagement.plugin({locale:'en-GB'}));
  await a.init(cfg.apiKey,uid,{serverZone:'US',fetchRemoteConfig:true,autocapture:{pageViews:true,sessions:true,attribution:true,formInteractions:false,elementInteractions:true}}).promise;
  const originalSetUserId=a.setUserId.bind(a);a.setUserId=id=>{if(id!==uid){localStorage.removeItem('explora-booking');localStorage.removeItem('explora-reservations')}uid=id;localStorage.setItem('explora-guest-id',id);return originalSetUserId(id)};
  const i=new a.Identify().set('synthetic',true).set('preferred_language','en').set('demo_brand','Explora Journeys');a.identify(i);sdk=true;
  for(const e of pending.splice(0))a.track(e.event_type,e.event_properties,{time:e.time,insert_id:crypto.randomUUID()});
  if(surface==='app'&&cfg.deploymentKey&&window.Experiment&&!forced){experiment=window.Experiment.Experiment.initializeWithAmplitudeAnalytics(cfg.deploymentKey,{automaticExposureTracking:false});await experiment.fetch();let v=experiment.variant(cfg.flagKey).value;if(['control','treatment'].includes(v)){variant=v;remote=true}}
  window.dispatchEvent(new CustomEvent('explora-ready'));
 }catch(e){console.warn('Explora tracking unavailable: '+e.message)}})();
 const api={ready,track,events,surface,cfg,variant:()=>variant,userId:()=>window.amplitude?.getUserId?.()||uid,setPage:p=>{page=p},isReady:()=>sdk,
  identify(p){if(!sdk)return;const i=new window.amplitude.Identify();Object.entries(p).forEach(([k,v])=>i.set(k,v));window.amplitude.identify(i)},
  async syncUser(){await ready;uid=window.amplitude?.getUserId?.()||uid;localStorage.setItem('explora-guest-id',uid);return uid},
  async expose(){await ready;if(experiment&&remote&&!forced)experiment.exposure(cfg.flagKey);return variant},
  async native(type){await ready;if(!sdk){window.exploraToast?.('Tracking is turned off here.');return false}const key=cfg[type+'Key'];if(!key){window.exploraToast?.('This experience is still being set up.');return false}window.engagement?.gs?.show(key);return true},
  async flush(){await ready;if(sdk)await window.amplitude.flush().promise},
  replayProperties(){return rp?.getSessionReplayProperties?.()||{}},
  async newGuest(){await ready;uid='explora-live-'+crypto.randomUUID();localStorage.setItem('explora-guest-id',uid);localStorage.removeItem('explora-booking');localStorage.removeItem('explora-reservations');if(sdk){window.amplitude.reset();window.amplitude.setUserId(uid)}location.href=surface==='web'?'./':'../'}
 };window.EA=api;
 window.exploraToast=text=>{const el=document.getElementById('toast');el.textContent=text;el.classList.add('show');setTimeout(()=>el.classList.remove('show'),3500)};
 window.exploraModal=html=>{document.getElementById('modal-content').innerHTML=html;document.getElementById('modal').showModal()};
 document.querySelector('#modal .close').onclick=()=>document.getElementById('modal').close();
 window.exploraControls=()=>{exploraModal('<span class="eyebrow">Presentation</span><h2>Demo settings</h2><p>Guest ID: <span class="amp-mask">'+api.userId()+'</span></p><p>Project '+cfg.projectId+' · '+(off?'Tracking off':'Tracking '+(sdk?'ready':'loading'))+'</p><div class="controls-row"><button data-demo="control">Show control variant</button><button data-demo="treatment">Show treatment variant</button><button data-demo="remote">Use Amplitude assignment</button><button data-demo="new">Start a new guest</button></div><p class="fine">Presentation variants do not generate real experiment exposures. The app is a browser simulation, not a native application.</p>');document.querySelectorAll('[data-demo]').forEach(b=>b.onclick=()=>{if(b.dataset.demo==='new')return api.newGuest();let u=new URL(location.href);if(b.dataset.demo==='remote')u.searchParams.delete('variant');else u.searchParams.set('variant',b.dataset.demo);location.href=u})};
})();
