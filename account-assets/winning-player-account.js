import {apiOrigin,siteFetch,saveSession,clearSession} from './account-assets/site-context.js';
const $=s=>document.querySelector(s),authBox=$('#auth'),workspace=$('#workspace'),authHeader={Authorization:'Bearer player-session'};
let artist=null,owner=false;
const note=(selector,message)=>{const n=$(selector);if(n)n.textContent=message;};
async function config(){const r=await fetch(apiOrigin+'/api/addon/config',{cache:'no-store'});if(!r.ok)throw Error('Account service unavailable.');return r.json();}
async function auth(path,data){const c=await config(),redirect='https://richrowmusic.com/winning-player-account.html?site=richrow&role=artist',endpoint=c.supabaseUrl+'/auth/v1/'+path+(path==='signup'?'?redirect_to='+encodeURIComponent(redirect):'');const r=await fetch(endpoint,{method:'POST',headers:{apikey:c.publishableKey,'Content-Type':'application/json'},body:JSON.stringify(data)});const b=await r.json();if(!r.ok)throw Error(b.msg||b.message||'Sign-in failed.');if(b.access_token)saveSession(b);return b;}
async function api(path,method='GET',body){const r=await siteFetch(apiOrigin+'/api/addon/'+path,{method,headers:{...authHeader,...(body===undefined?{}:{'Content-Type':'application/json','X-Rich-Row-Request':'1'})},...(body===undefined?{}:{body:JSON.stringify(body)})});const b=await r.json();if(!r.ok)throw Error(b.error||'Account request failed.');return b;}
async function uploadFile(file,purpose){const r=await siteFetch(apiOrigin+'/api/addon/upload?purpose='+purpose,{method:'POST',headers:{...authHeader,'X-Rich-Row-Request':'1','X-File-Name':encodeURIComponent(file.name),'Content-Type':file.type||'application/octet-stream'},body:file});const b=await r.json();if(!r.ok)throw Error(b.error||'Upload failed.');return b;}
function setAuthState(yes){authBox.classList.toggle('hidden',yes);workspace.classList.toggle('hidden',!yes);}
function roleStatus(role){if(!role)return 'No access requested yet.';if(role.status==='active')return 'Access active.';if(role.status==='pending')return 'Request pending Winning Team 440 owner approval.';if(role.status==='rejected')return 'Request was declined. Contact the owner.';return 'Access is suspended. Contact the owner.';}
function showArtist(data){
 artist=data.account;const card=$('#artist-profile-card'),upload=$('#upload-card');
 card.classList.toggle('hidden',!data.canTeam);upload.classList.toggle('hidden',!data.canTeam||!artist||artist.status!=='active'||!artist.verified_at);
 if(!data.canTeam)return;
 if(artist){$('#profile [name=artist_name]').value=artist.artist_name||'';$('#profile [name=website_url]').value=artist.website_url||'';$('#profile').classList.toggle('hidden',artist.status==='active'&&!!artist.verified_at);$('#verify-box').classList.toggle('hidden',artist.status==='active'&&!!artist.verified_at);note('#profile-note',artist.verified_at?'Website verified. Music uploads are enabled.':'Website is not verified. Resubmit your website to display its DNS verification record.');renderTracks(data.tracks||[]);}
 else {$('#profile').classList.remove('hidden');$('#verify-box').classList.add('hidden');note('#profile-note','Connect and verify your artist website to enable uploads.');}
}
function renderTracks(tracks){$('#tracks').replaceChildren(...tracks.map(t=>{const x=document.createElement('div');x.className='track';x.textContent=t.title+' — '+t.artist_name+' · '+t.status;return x;}));if(artist?.id){$('#embed-box').classList.remove('hidden');$('#embed-code').textContent='<iframe title="The Winning Player — '+artist.artist_name+'" src="https://richrowmusic.com/winning-player.html?artist_id='+artist.id+'" width="100%" height="520" loading="lazy" allow="autoplay"></iframe>';}}
async function load(){
 try{
  const roles=await api('account-roles?site=richrow');
  const customer=roles.find(r=>r.role==='customer')||null,team=roles.find(r=>r.role==='staff')||null;
  owner=await api('winning-player-owner').then(()=>true).catch(()=>false);
  const canTeam=owner||team?.status==='active';
  setAuthState(true);
  $('#request-customer').classList.toggle('hidden',!!customer);
  $('#request-team').classList.toggle('hidden',!!team||owner);
  note('#customer-status',customer?roleStatus(customer):'');
  note('#team-status',owner?'Primary owner access active.':roleStatus(team));
  $('#owner-status').textContent='';
  $('#customer-tools').classList.toggle('hidden',customer?.status!=='active');
  $('#team-tools').classList.toggle('hidden',!canTeam);
  $('#owner-tools').classList.toggle('hidden',!owner);
  const data=canTeam?await api('winning-player-account'):{account:null,tracks:[]};
  showArtist({...data,canTeam});
 }catch(e){setAuthState(false);note('#auth-note',e.message);}
}
async function requestRole(role,button){button.disabled=true;try{await api('account-roles','POST',{site:'richrow',role});await load();}catch(e){note(role==='customer'?'#customer-status':'#team-status',e.message);}finally{button.disabled=false;}}
for(const [selector,path] of [['#signin','token?grant_type=password'],['#signup','signup']])$(selector).addEventListener('submit',async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{const out=await auth(path,Object.fromEntries(new FormData(e.currentTarget)));if(!out.access_token)note('#auth-note','Check your email to verify your account, then sign in.');else{await load();note('#auth-note','Signed in.');}}catch(err){note('#auth-note',err.message);}finally{b.disabled=false;}});
$('#request-customer').onclick=e=>requestRole('customer',e.currentTarget);
$('#request-team').onclick=e=>requestRole('staff',e.currentTarget);
$('#profile').addEventListener('submit',async e=>{e.preventDefault();const b=e.currentTarget.querySelector('button');b.disabled=true;try{const out=await api('winning-player-account','POST',Object.fromEntries(new FormData(e.currentTarget)));artist=out.account;$('#dns-record').textContent='Type: TXT\nHost/Name: '+out.verification.host+'\nValue: '+out.verification.value;$('#verify-box').classList.remove('hidden');note('#profile-note','Verification record created. Add it to your website DNS, then check it here.');}catch(err){note('#profile-note',err.message);}finally{b.disabled=false;}});
$('#verify').onclick=async()=>{const b=$('#verify');b.disabled=true;try{await api('winning-player-verify','POST',{});note('#profile-note','Website verified. You can upload music now.');await load();}catch(err){note('#profile-note',err.message);}finally{b.disabled=false;}};
$('#upload').addEventListener('submit',async e=>{e.preventDefault();const form=e.currentTarget,b=form.querySelector('button');b.disabled=true;try{const d=Object.fromEntries(new FormData(form)),audio=await uploadFile(d.audio,'submission');let artwork=null;if(d.artwork?.size)artwork=await uploadFile(d.artwork,'artwork');await api('winning-player-track','POST',{title:d.title,audio_media_id:audio.id,artwork_media_id:artwork?.id||null,rights:new FormData(form).get('rights')==='on'});form.reset();note('#upload-note','Track published to your Winning Player.');await load();}catch(err){note('#upload-note',err.message);}finally{b.disabled=false;}});
$('#signout').onclick=()=>{clearSession();artist=null;owner=false;setAuthState(false);note('#auth-note','Signed out.');};
await load();if(new URLSearchParams(location.search).get('verified')==='1')note('#auth-note','Email verified through Resend. Sign in to continue.');