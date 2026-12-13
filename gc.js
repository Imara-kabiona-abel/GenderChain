/* GenderChain : comptes utilisateurs, mesure d'audience anonyme, articles. Dépend de gc-config.js, gc-core.js et vendor/supabase.js */
(function(){
"use strict";
var C=window.GC||{},G=window.GCore,$=function(i){return document.getElementById(i)},esc=G.esc;
var configured=/^https:\/\/[a-z0-9-]+\.supabase\.co$/i.test(C.SUPABASE_URL||'')&&C.SUPABASE_ANON_KEY&&C.SUPABASE_ANON_KEY.indexOf('COLLE_ICI')<0&&window.supabase;

var T={fr:{login:'Connexion',acct:'Mon compte',signin:'Se connecter',signup:'Créer un compte',email:'Adresse e-mail',pwd:'Mot de passe (10 caractères minimum)',name:'Nom complet',forgot:'Mot de passe oublié ?',
  send:'Envoyer le lien',checkMail:'Vérifiez votre boîte mail : un message vous a été envoyé.',bad:'Identifiants incorrects ou compte non confirmé.',short:'Le mot de passe doit contenir au moins 10 caractères.',
  hello:'Bonjour',save:'Enregistrer',saved:'Enregistré.',certs:'Mes certificats',none:'Aucun certificat pour le moment.',verify:'Vérifier',newpwd:'Nouveau mot de passe',change:'Changer le mot de passe',
  out:'Se déconnecter',admin:'Espace administrateur',close:'Fermer',read:'Lire',soon:'Les articles seront bientôt disponibles.',empty:'Aucun article publié pour le moment.',
  privacy:'En créant un compte, vous acceptez que votre e-mail serve uniquement à vous identifier et à vous envoyer les messages liés à votre compte.',err:'Une erreur est survenue. Réessayez.'},
 en:{login:'Log in',acct:'My account',signin:'Sign in',signup:'Create account',email:'Email address',pwd:'Password (10 characters minimum)',name:'Full name',forgot:'Forgot password?',
  send:'Send link',checkMail:'Check your inbox: a message has been sent to you.',bad:'Wrong credentials or unconfirmed account.',short:'Password must be at least 10 characters.',
  hello:'Hello',save:'Save',saved:'Saved.',certs:'My certificates',none:'No certificate yet.',verify:'Verify',newpwd:'New password',change:'Change password',
  out:'Sign out',admin:'Admin area',close:'Close',read:'Read',soon:'Articles are coming soon.',empty:'No published article yet.',
  privacy:'By creating an account you agree that your email is used only to identify you and to send you messages related to your account.',err:'Something went wrong. Please try again.'}};
var t=function(k){return T[G.lang()][k]||k};

/* ---------- Styles (isolés par le préfixe gc-) ---------- */
var st=document.createElement('style');st.textContent=
'.gc-dlg{border:0;border-radius:16px;padding:0;max-width:min(520px,94vw);width:100%;box-shadow:0 30px 80px rgba(0,0,0,.4);color:#1b1730;background:#fff;font:15px/1.5 system-ui,sans-serif}'
+'.gc-dlg::backdrop{background:rgba(15,10,35,.65)}.gc-in{padding:26px;max-height:88vh;overflow:auto}.gc-dlg h2{font-size:1.25rem;margin-bottom:10px}.gc-dlg h3{font-size:1.05rem;margin:14px 0 6px}'
+'.gc-x{float:right;border:0;background:#eee;border-radius:50%;width:32px;height:32px;cursor:pointer;font-size:1rem}.gc-tabs{display:flex;gap:6px;margin:6px 0 14px}'
+'.gc-tabs button{flex:1;border:1px solid #ddd;background:#fff;padding:9px;border-radius:8px;cursor:pointer;font:600 .85rem inherit}.gc-tabs .on{background:#6d28d9;color:#fff;border-color:#6d28d9}'
+'.gc-dlg label{display:block;font-size:.8rem;font-weight:600;color:#555;margin:10px 0 3px}.gc-dlg input{width:100%;padding:10px;border:1px solid #ccc;border-radius:8px;font:inherit}'
+'.gc-b{border:0;background:#6d28d9;color:#fff;padding:11px 16px;border-radius:10px;font:700 .9rem inherit;cursor:pointer;margin-top:12px}.gc-b.s{background:#fff;color:#1b1730;border:1px solid #ccc}.gc-b:disabled{opacity:.5}'
+'.gc-msg{margin-top:10px;font-size:.85rem;min-height:1.2em}.gc-small{font-size:.76rem;color:#666;margin-top:8px}.gc-link{background:none;border:0;color:#6d28d9;cursor:pointer;text-decoration:underline;font:inherit;padding:0}'
+'.gc-art{display:grid;grid-template-columns:repeat(auto-fit,minmax(250px,1fr));gap:18px}.gc-card{background:#fff;border:1px solid rgba(120,100,180,.25);border-radius:14px;overflow:hidden;display:flex;flex-direction:column;color:#1b1730}'
+'.gc-card img{width:100%;height:150px;object-fit:cover}.gc-card div{padding:16px;display:flex;flex-direction:column;gap:8px;flex:1}.gc-card h3{font-size:1.05rem;margin:0}.gc-card p{font-size:.9rem;color:#444;margin:0}'
+'.gc-tag{font:600 .7rem monospace;text-transform:uppercase;letter-spacing:.08em;color:#6d28d9}.gc-body p,.gc-body li{margin:.6em 0}.gc-body ul{padding-left:1.2em}.gc-body a{color:#6d28d9}'
+'.gc-cert{border:1px solid #e3def5;border-radius:10px;padding:10px;margin:8px 0;font-size:.85rem}.gc-nav{margin-left:8px}';
document.head.appendChild(st);

function dlg(id){var d=document.createElement('dialog');d.className='gc-dlg';d.id=id;d.innerHTML='<div class="gc-in"></div>';document.body.appendChild(d);
  d.addEventListener('click',function(e){if(e.target===d)d.close()});return d}
var dAcct=dlg('gcAcct'),dArt=dlg('gcArt'),sb=null,user=null,profile=null,mode='signin',captcha='';

/* ---------- Articles (lisibles sans compte) ---------- */
function artSection(){return $('articlesGrid')}
function fdate(s){try{return new Date(s).toLocaleDateString(G.lang()==='en'?'en-GB':'fr-FR',{day:'numeric',month:'long',year:'numeric'})}catch(e){return''}}
async function loadPosts(){
  var g=artSection();if(!g)return;
  if(!sb){g.innerHTML='<p>'+esc(t('soon'))+'</p>';return}
  var r=await sb.from('posts').select('slug,title,excerpt,cover_url,category,published_at').eq('published',true).order('published_at',{ascending:false}).limit(9);
  if(r.error||!r.data||!r.data.length){g.innerHTML='<p>'+esc(r.error?t('err'):t('empty'))+'</p>';return}
  g.className='gc-art';
  g.innerHTML=r.data.map(function(p){return'<article class="gc-card">'+(p.cover_url?'<img src="'+esc(p.cover_url)+'" alt="" loading="lazy">':'')
    +'<div><span class="gc-tag">'+esc(p.category)+' · '+esc(fdate(p.published_at))+'</span><h3>'+esc(p.title)+'</h3><p>'+esc(p.excerpt||'')+'</p>'
    +'<button class="gc-b" data-slug="'+esc(p.slug)+'">'+esc(t('read'))+'</button></div></article>'}).join('')}
async function openPost(slug){
  if(!sb||!/^[a-z0-9-]{3,80}$/.test(slug))return;
  var r=await sb.from('posts').select('title,body,cover_url,category,published_at').eq('slug',slug).eq('published',true).maybeSingle();
  if(!r.data)return;var p=r.data;
  dArt.firstChild.innerHTML='<button class="gc-x" aria-label="'+esc(t('close'))+'">✕</button><span class="gc-tag">'+esc(p.category)+' · '+esc(fdate(p.published_at))+'</span><h2>'+esc(p.title)+'</h2>'
    +(p.cover_url?'<img src="'+esc(p.cover_url)+'" alt="" style="width:100%;border-radius:10px;margin:8px 0">':'')+'<div class="gc-body">'+G.md(p.body)+'</div>';
  if(!dArt.open)dArt.showModal();history.replaceState(null,'','#article='+slug)}
document.addEventListener('click',function(e){var b=e.target.closest('[data-slug]');if(b)openPost(b.dataset.slug);
  if(e.target.closest('.gc-x')){var d=e.target.closest('dialog');if(d)d.close()}});
dArt.addEventListener('close',function(){if(/^#article=/.test(location.hash))history.replaceState(null,'',location.pathname+location.search)});

/* ---------- Audience anonyme : sans cookie, sans IP, une mesure par chargement de page ---------- */
function track(){
  if(!sb||navigator.doNotTrack==='1'||/\/(admin|certificat)\.html$/.test(location.pathname))return;
  var sid=sessionStorage.getItem('gc_sid');
  if(!sid){sid=(crypto.randomUUID?crypto.randomUUID():String(Math.random()).slice(2)+String(Date.now()));sessionStorage.setItem('gc_sid',sid)}
  var ref='';try{var u=new URL(document.referrer);if(u.host&&u.host!==location.host)ref=u.host}catch(e){}
  sb.rpc('log_visit',{p_path:location.pathname||'/',p_ref:ref,p_sid:sid.slice(0,40),p_lang:G.lang(),p_device:innerWidth<768?'mobile':'desktop'}).then(function(){},function(){})}

/* ---------- Comptes ---------- */
function turnstileInit(){
  if(!C.TURNSTILE_SITEKEY)return;var box=$('gcCap');if(!box)return;
  function draw(){if(window.turnstile&&box&&!box.dataset.d){box.dataset.d=1;window.turnstile.render(box,{sitekey:C.TURNSTILE_SITEKEY,callback:function(tk){captcha=tk}})}}
  if(window.turnstile)draw();else if(!document.getElementById('gcTs')){var s=document.createElement('script');s.id='gcTs';s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit';s.onload=draw;document.head.appendChild(s)}}
function msg(text,ok){var m=$('gcMsg');if(m){m.style.color=ok?'#157347':'#b3261e';m.textContent=text}}
function opts(extra){var o=extra||{};if(captcha)o.captchaToken=captcha;return o}
function resetCap(){captcha='';if(window.turnstile&&$('gcCap'))try{window.turnstile.reset()}catch(e){}}

function renderForm(){
  var f=dAcct.firstChild,su=mode==='signup';
  f.innerHTML='<button class="gc-x" aria-label="'+esc(t('close'))+'">✕</button><h2>GenderChain</h2>'
   +'<div class="gc-tabs"><button data-m="signin" class="'+(!su&&mode!=='forgot'?'on':'')+'">'+esc(t('signin'))+'</button><button data-m="signup" class="'+(su?'on':'')+'">'+esc(t('signup'))+'</button></div>'
   +'<form id="gcForm" novalidate>'+(su?'<label for="gcName">'+esc(t('name'))+'</label><input id="gcName" autocomplete="name" maxlength="80">':'')
   +'<label for="gcEmail">'+esc(t('email'))+'</label><input id="gcEmail" type="email" autocomplete="email" required maxlength="120">'
   +(mode==='forgot'?'':'<label for="gcPwd">'+esc(t('pwd'))+'</label><input id="gcPwd" type="password" autocomplete="'+(su?'new-password':'current-password')+'" required minlength="10" maxlength="72">')
   +'<div id="gcCap"></div><button class="gc-b" type="submit">'+esc(mode==='forgot'?t('send'):su?t('signup'):t('signin'))+'</button>'
   +(mode==='forgot'?'':'<p class="gc-small"><button type="button" class="gc-link" data-m="forgot">'+esc(t('forgot'))+'</button></p>')
   +(su?'<p class="gc-small">'+esc(t('privacy'))+'</p>':'')+'<p class="gc-msg" id="gcMsg" role="status"></p></form>';
  turnstileInit()}
async function onSubmit(e){
  e.preventDefault();var em=$('gcEmail').value.trim(),pw=$('gcPwd')?$('gcPwd').value:'',btn=e.target.querySelector('.gc-b');
  if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em)){msg(t('bad'));return}
  if(mode!=='forgot'&&pw.length<10){msg(t('short'));return}
  btn.disabled=true;
  try{
    if(mode==='signin'){var r=await sb.auth.signInWithPassword({email:em,password:pw,options:opts()});if(r.error){msg(t('bad'));resetCap()}else{dAcct.close()}}
    else if(mode==='signup'){var r2=await sb.auth.signUp({email:em,password:pw,options:opts({data:{full_name:($('gcName').value||'').trim().slice(0,80)},emailRedirectTo:location.origin+'/'})});
      if(r2.error)msg(r2.error.message&&/password/i.test(r2.error.message)?t('short'):t('err'));else msg(t('checkMail'),true);resetCap()}
    else{await sb.auth.resetPasswordForEmail(em,{redirectTo:location.origin+'/',captchaToken:captcha||undefined});msg(t('checkMail'),true);resetCap()}
  }catch(x){msg(t('err'))}
  btn.disabled=false}

async function renderAccount(){
  var f=dAcct.firstChild;
  f.innerHTML='<button class="gc-x" aria-label="'+esc(t('close'))+'">✕</button><h2>'+esc(t('hello'))+' '+esc((profile&&profile.full_name)||'')+'</h2><p class="gc-small">'+esc(user.email)+'</p>'
   +'<label for="gcFn">'+esc(t('name'))+'</label><input id="gcFn" maxlength="80" value="'+esc((profile&&profile.full_name)||'')+'"><button class="gc-b" id="gcSaveN">'+esc(t('save'))+'</button>'
   +'<h3>'+esc(t('certs'))+'</h3><div id="gcCerts">…</div>'
   +'<h3>'+esc(t('change'))+'</h3><label for="gcNp">'+esc(t('newpwd'))+'</label><input id="gcNp" type="password" autocomplete="new-password" minlength="10" maxlength="72"><button class="gc-b s" id="gcPw">'+esc(t('change'))+'</button>'
   +(profile&&profile.role==='admin'?'<p style="margin-top:14px"><a href="admin.html">'+esc(t('admin'))+' →</a></p>':'')
   +'<p><button class="gc-b s" id="gcOut">'+esc(t('out'))+'</button></p><p class="gc-msg" id="gcMsg" role="status"></p>';
  var r=await sb.from('certificates').select('code,title,issued_on,kind').order('issued_on',{ascending:false});
  $('gcCerts').innerHTML=(r.data&&r.data.length)?r.data.map(function(c){return'<div class="gc-cert"><b>'+esc(c.title)+'</b><br>'+esc(c.issued_on)+' · <a href="certificat.html?code='+encodeURIComponent(c.code)+'">'+esc(t('verify'))+' ('+esc(c.code)+')</a></div>'}).join(''):'<p class="gc-small">'+esc(t('none'))+'</p>'}
dAcct.addEventListener('click',async function(e){
  var m=e.target.closest('[data-m]');if(m&&!user){mode=m.dataset.m;renderForm();return}
  if(e.target.id==='gcOut'){await sb.auth.signOut();dAcct.close()}
  if(e.target.id==='gcSaveN'){var r=await sb.from('profiles').update({full_name:$('gcFn').value.trim().slice(0,80)}).eq('id',user.id);if(!r.error){profile.full_name=$('gcFn').value.trim();msg(t('saved'),true)}else msg(t('err'))}
  if(e.target.id==='gcPw'){var p=$('gcNp').value;if(p.length<10){msg(t('short'));return}var r2=await sb.auth.updateUser({password:p});if(r2.error)msg(t('err'));else{msg(t('saved'),true);$('gcNp').value=''}}});
dAcct.addEventListener('submit',function(e){if(e.target.id==='gcForm')onSubmit(e)});

function openAcct(){if(user){renderAccount()}else{mode='signin';renderForm()}if(!dAcct.open)dAcct.showModal()}
async function refreshProfile(){
  if(!user){profile=null;return}
  var r=await sb.from('profiles').select('full_name,role').eq('id',user.id).maybeSingle();profile=r.data||{full_name:'',role:'member'}}
function navButton(){
  var nav=$('navLinks');if(!nav||$('gcBtn'))return;
  var b=document.createElement('button');b.id='gcBtn';b.className='btn gc-nav';b.type='button';b.addEventListener('click',openAcct);nav.appendChild(b);setLabel()}
function setLabel(){var b=$('gcBtn');if(b)b.textContent=user?t('acct'):t('login')}

function start(){
  navButton();
  if(!configured){loadPosts();return}
  sb=window.supabase.createClient(C.SUPABASE_URL,C.SUPABASE_ANON_KEY,{auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:true}});
  sb.auth.onAuthStateChange(function(ev,session){
    user=session&&session.user||null;
    setTimeout(async function(){await refreshProfile();setLabel();
      if(ev==='PASSWORD_RECOVERY'){mode='recovery';var f=dAcct.firstChild;f.innerHTML='<h2>'+esc(t('newpwd'))+'</h2><label for="gcNp">'+esc(t('newpwd'))+'</label><input id="gcNp" type="password" autocomplete="new-password" minlength="10"><button class="gc-b" id="gcPw">'+esc(t('change'))+'</button><p class="gc-msg" id="gcMsg"></p>';if(!dAcct.open)dAcct.showModal()}
      if(dAcct.open&&user&&mode!=='recovery')renderAccount()},0)});
  loadPosts();track();
  var m=location.hash.match(/^#article=([a-z0-9-]{3,80})$/);if(m)openPost(m[1]);
  document.addEventListener('change',function(e){if(e.target.name==='lang'){setLabel();loadPosts()}})}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',start);else start();
window.__gc={get sb(){return sb}};
})();
