// RISE training: same-origin media, intentionally outside the service-worker cache.
// Keep all media in videos/ to preserve subdirectory hosting on GitHub Pages.
(function(){
 const movies=[
 ['PowerClean bromine feeder','RISE-PowerClean-Bromine-Feeder.mp4'],
 ['Cartridge filter cleaning','RISE-Cartridge-Filter-Maintenance-Training.mp4'],
 ['Treadmill belt tracking','RISE-Treadmill-Belt-Tracking-Training.mp4'],
 ['Drain, clean and refill','RISE-Drain-Clean-and-Refill-Training.mp4'],
 ['Weekly surface cleaning','RISE-Weekly-Surface-Cleaning-Training.mp4'],
 ['Monthly GFCI testing','RISE-GFCI-Monthly-Testing.mp4'],
 ['Fresh fill and water chemistry startup','RISE-Fresh-Fill-and-Water-Chemistry-Startup.mp4'],
 ['Badu jet and massage hose','RISE-Badu-Jet-and-Massage-Hose-Training.mp4']
 ];
 const section=document.createElement('section');section.id='riseTrainingVideos';section.className='hidden';
 section.innerHTML='<div class="card"><h2>RISE Training Videos</h2><p>Choose a video to watch here. Use the owner’s manual and the procedure for your installed equipment. Internet required.</p><div id="riseTrainingChoices"></div></div><div id="riseTrainingPlayer" class="card" hidden><h3 id="riseTrainingTitle"></h3><video id="riseTrainingMedia" class="video" controls playsinline preload="metadata" style="width:100%;max-height:65vh;background:#000"></video><p id="riseTrainingError" role="status" class="muted"></p><p><a id="riseTrainingFallback" target="_blank" rel="noopener">Open video separately</a></p><button type="button" class="secondary" id="riseTrainingClose">Close Video</button></div><div class="card"><button type="button" class="secondary" onclick="returnPoolCareTools()">Back to Pool Care Tools</button><button type="button" class="secondary" onclick="show(\'home\')">Back to Home</button></div>';
 document.querySelector('main').appendChild(section);
 const player=$('riseTrainingMedia'), panel=$('riseTrainingPlayer'), status=$('riseTrainingError');
 const isRise=()=>selectedCareModel(cur())==='RISE';
 function stop(){player.pause();if(player.hasAttribute('src')){player.removeAttribute('src');player.load();}panel.hidden=true;status.textContent='';}
 function choose(i){
  if(!isRise())return;
  const [title,file]=movies[i], src=new URL('videos/'+file,document.baseURI).href;
  player.pause();$('riseTrainingTitle').textContent=title;$('riseTrainingFallback').href=src;status.textContent='';
  panel.hidden=false;player.src=src;player.load();panel.scrollIntoView({block:'nearest'});
  const attempt=player.play();if(attempt)attempt.catch(()=>{if(player.error)status.textContent='Video could not load. Check your connection and try opening the video separately.'});
 }
 player.addEventListener('error',()=>{if(player.hasAttribute('src'))status.textContent='Video could not load. Check your connection and try opening the video separately.';});
 $('riseTrainingClose').onclick=stop;
 movies.forEach(([title],i)=>{if(i===0||i===6){const h=document.createElement('h3');h.textContent=i===0?'Maintenance':'Operation & Setup';$('riseTrainingChoices').appendChild(h);}const b=document.createElement('button');b.type='button';b.className='secondary';b.textContent='▶ '+title;b.onclick=()=>choose(i);$('riseTrainingChoices').appendChild(b);});
 const previousShow=show;
 show=function(id){if(id==='riseTrainingVideos'&&!isRise())return;if(id!=='riseTrainingVideos')stop();previousShow(id);};
 const previousHome=renderHomeMaintenanceSummary;
 renderHomeMaintenanceSummary=function(){previousHome();if(!isRise())return;homeSummary.insertAdjacentHTML('beforeend',filterReplacementHomeCard());const b=document.createElement('button');b.type='button';b.className='secondary';b.id='riseTrainingEntry';b.textContent='▶ RISE Training Videos';b.onclick=()=>show('riseTrainingVideos');( $('poolCareTools') || homeSummary ).appendChild(b);};
 renderHomeMaintenanceSummary();
})();

// Contextual video controls: keep the current maintenance form and unsaved inputs intact.
(function(){
 const titles=['PowerClean bromine feeder','Cartridge filter cleaning','Treadmill belt tracking','Drain, clean and refill','Weekly surface cleaning','Monthly GFCI testing','Fresh fill and water chemistry startup','Badu jet and massage hose'];
 const files=['RISE-PowerClean-Bromine-Feeder.mp4','RISE-Cartridge-Filter-Maintenance-Training.mp4','RISE-Treadmill-Belt-Tracking-Training.mp4','RISE-Drain-Clean-and-Refill-Training.mp4','RISE-Weekly-Surface-Cleaning-Training.mp4','RISE-GFCI-Monthly-Testing.mp4','RISE-Fresh-Fill-and-Water-Chemistry-Startup.mp4','RISE-Badu-Jet-and-Massage-Hose-Training.mp4'];
 const taskVideos={'weekly-tabs':0,'monthly-filter':1,'filter-pressure':1,pressure:1,'daily-belt-tracking':2,'weekly-stainless':4,'weekly-wipe':4};
 const isRise=()=>selectedCareModel(cur())==='RISE';
 const button=i=>'<button type="button" class="secondary rise-context-video" onclick="openRiseTrainingVideo('+i+')">▶ Watch animation: '+titles[i]+'</button>';
 const modal=document.createElement('div');
 modal.id='riseContextVideo';modal.className='modal hidden';modal.style.zIndex='100000';
 modal.setAttribute('role','dialog');modal.setAttribute('aria-modal','true');modal.setAttribute('aria-labelledby','riseContextTitle');
 modal.innerHTML='<div class="modalbox" style="max-width:900px;max-height:92vh;overflow:auto"><h2 id="riseContextTitle"></h2><video id="riseContextMedia" class="video" controls playsinline preload="metadata" style="width:100%;max-height:65vh;background:#000"></video><p id="riseContextError" role="status"></p><p><a id="riseContextAlternative" target="_blank" rel="noopener">Open video separately</a></p><button class="secondary" type="button" id="riseContextClose">Close video — return to current step</button></div>';
 document.body.appendChild(modal);
 const media=$('riseContextMedia');let focus=null;
 function close(){
  if(modal.classList.contains('hidden'))return;
  media.pause();media.removeAttribute('src');media.load();modal.classList.add('hidden');if(focus?.isConnected)focus.focus();
 }
 window.openRiseTrainingVideo=function(i){
  if(!isRise()||!files[i])return;
  focus=document.activeElement;const url=new URL('videos/'+files[i],document.baseURI).href;
  $('riseContextTitle').textContent=titles[i];$('riseContextError').textContent='';
  $('riseContextAlternative').href=url;modal.classList.remove('hidden');media.src=url;media.load();$('riseContextClose').focus();
 };
 $('riseContextClose').onclick=close;
 modal.addEventListener('click',e=>{if(e.target===modal)close()});
 media.addEventListener('error',()=>{if(media.hasAttribute('src'))$('riseContextError').textContent='Unable to load video. Check your internet connection or open the video separately.'});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!modal.classList.contains('hidden')){e.preventDefault();e.stopImmediatePropagation();close();}},true);
 // Guided workflow: the exact step's video, immediately above its controls.
 const beforeDraw=drawGuide;
 drawGuide=function(){const result=beforeDraw.apply(this,arguments);const i=taskVideos[guideSteps[guideIndex]],body=$('guideBody');if(isRise()&&body&&i!==undefined)body.insertAdjacentHTML('afterbegin',button(i));return result;};
 // Checklist: task-level video access without navigating away from the task.
 const beforeGroups=renderMaintenanceTaskGroups;
 renderMaintenanceTaskGroups=function(tasks){const html=beforeGroups.apply(this,arguments);if(!isRise())return html;
  const t=document.createElement('template');t.innerHTML=html;
  t.content.querySelectorAll('[data-maintenance-task]').forEach(el=>{const i=taskVideos[el.dataset.maintenanceTask];if(i!==undefined)el.querySelector('b')?.insertAdjacentHTML('afterend',button(i));});
  return t.innerHTML;
 };
 // Surface-care modal is opened by both checklist and guided maintenance.
 const beforeSurface=window.openSurfaceCareGuide;
 window.openSurfaceCareGuide=function(){const result=beforeSurface.apply(this,arguments);if(isRise())$('surfaceCareContents')?.insertAdjacentHTML('afterbegin',button(4));return result;};
 if($('surfaceCareEntry'))$('surfaceCareEntry').onclick=window.openSurfaceCareGuide;
 // Screens and reference sections. RISE only; never show other models' procedures.
 function place(id,items){
  const host=document.querySelector('#'+id+' .card');if(!host)return;
  host.querySelectorAll('.rise-context-video').forEach(b=>b.remove());
  if(isRise())host.querySelector('h2,h3')?.insertAdjacentHTML('afterend',items.map(button).join(''));
 }
 const beforeShow=show;
 show=function(id){close();const result=beforeShow.apply(this,arguments);
  if(id==='fresh')place('fresh',[3,6]);
  if(id==='beltTracking')place('beltTracking',[2]);
  if(id==='cleaningSchedule')place('cleaningSchedule',[3,4,5]);
  if(id==='stainlessCare')place('stainlessCare',[4]);
  return result;
 };
})();
