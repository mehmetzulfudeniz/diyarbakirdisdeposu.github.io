'use strict';
(() => {
 const $=id=>document.getElementById(id), api='https://api.github.com/repos/mehmetzulfudeniz/diyarbakirdisdeposu.github.io';
 const clean=s=>String(s??'').trim(), lines=id=>[...new Set($(id).value.split('\n').map(clean).filter(Boolean))], key=id=>String(id);
 const currency=n=>new Intl.NumberFormat('tr-TR',{style:'currency',currency:'TRY'}).format(n);
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
 const validAsset=p=>typeof p==='string'&&/^assets\/[a-zA-Z0-9_/-]+\.(webp|png|jpe?g|avif)$/i.test(p)?p:'';
 const uid=()=>Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,10);
 let data, original, dirty=false, busy=false, productId=null, campaignId=null, pending=null, processing=false, editorBase='', campaignBase='';
 const changes=new Map(), campaignChanges=new Map(), campaignPreviewCache=new Map();
 let campaignPending=null, campaignRemove=false;
 const campaignPhoto=c=>c?(campaignChanges.get(c.id)?.uri||campaignPreviewCache.get(c.image)||validAsset(c.image)):"";
 const status=t=>$('status').textContent=t;
 const setDirty=()=>{dirty=true;sync()};
 function sync(){ $('total').textContent=data?.products.length??'—'; $('publish').disabled=!dirty||busy; $('dirty-label').textContent=dirty?'Yayınlanmamış değişiklikler':'Değişiklik yok'; }
 function priceValue(v){const s=clean(v);if(!s)return undefined;if(!/^\d+(?:[,.]\d{1,2})?$/.test(s))throw Error('Fiyatı 12500 veya 12500,50 biçiminde yazın.');const n=Number(s.replace(',','.'));if(!Number.isFinite(n)||n<0||n>999999999)throw Error('Geçerli bir fiyat girin.');return Math.round(n*100)/100;}
 const priceOf=id=>data.prices[key(id)]||{};
 const photoOf=id=>changes.get(key(id))?.small||validAsset(data.images[key(id)]);
 const findProduct=id=>data.products.find(p=>key(p[0])===key(id));
 function productSnapshot(){return JSON.stringify(['name','brand','cat','desc','price','sale'].map(id=>$(id).value));}
 function selectedCampaignProducts(){return [...$('campaign-product').querySelectorAll('input:checked')].map(e=>e.value);}
 function campaignSnapshot(){return JSON.stringify(['campaign-title','campaign-desc'].map(id=>$(id).value).concat([selectedCampaignProducts(),$('campaign-active').checked]));}
 function countCampaignProducts(){$('campaign-selected-count').textContent=selectedCampaignProducts().length+' ürün seçildi';}
 function closeDialog(id){if(busy||processing)return;if(id==='editor'&&(pending||productSnapshot()!==editorBase)&&!confirm('Kaydedilmemiş değişiklikler kapatılsın mı?'))return;if(id==='campaign-editor'&&(campaignPending||campaignRemove||campaignSnapshot()!==campaignBase)&&!confirm('Kaydedilmemiş değişiklikler kapatılsın mı?'))return;$(id).close();if(id==='publish-dialog')$('token').value='';}
 document.querySelectorAll('[data-close]').forEach(b=>b.onclick=()=>closeDialog(b.dataset.close));
 for(const id of ['editor','campaign-editor','publish-dialog'])$(id).addEventListener('cancel',e=>{e.preventDefault();closeDialog(id)});
 function updateLists(){
 const filter=$('filter').value;
 $('filter').replaceChildren(new Option('Tüm kategoriler',''),...data.categories.map(c=>new Option(c,c)));
 $('filter').value=data.categories.includes(filter)?filter:'';
 $('cats').value=data.categories.join('\n');
 $('brands').value=data.brands.join('\n');
 $('brand-options').replaceChildren(...data.brands.map(b=>new Option(b,b)));
 renderProducts();renderCampaigns();sync();
 }
 function renderProducts(){
 const q=clean($('search').value).toLocaleLowerCase('tr-TR'), cat=$('filter').value;
 const rows=data.products.filter(p=>(!cat||p[3]===cat)&&[p[1],p[2],p[3]].join(' ').toLocaleLowerCase('tr-TR').includes(q));
 $('items').replaceChildren(...rows.map(p=>{
 const b=make('button',undefined,'product');b.type='button';b.onclick=()=>openProduct(p[0]);b.setAttribute('aria-label',p[2]+' düzenle');
 const thumb=make('div',undefined,'thumb'),src=photoOf(p[0]);if(src){const img=make('img');img.src=src;img.alt='';img.loading='lazy';thumb.append(img);img.onerror=()=>thumb.replaceChildren(make('span','Fotoğraf yok'));}else thumb.append(make('span','Fotoğraf yok'));
 const info=make('div',undefined,'product-info');info.append(make('small',p[1]||p[3]),make('strong',p[2]));
 const prices=priceOf(p[0]),pr=make('div',undefined,'product-price');
 if(prices.sale!==undefined&&prices.regular!==undefined){pr.append(make('s',currency(prices.regular)),document.createTextNode(' '+currency(prices.sale)));}
 else pr.textContent=prices.regular!==undefined?currency(prices.regular):'Teklif alın';
 info.append(pr);b.append(thumb,info);return b;
 }));$('empty').hidden=!!rows.length;
 }
 function renderCampaigns(){
 $('campaign-list').replaceChildren(...data.campaigns.map(c=>{const b=make('button',undefined,'campaign-row');b.type='button';b.onclick=()=>openCampaign(c.id);const title=make('div',c.title,'campaign-row-title');title.append(make('span',c.active?'Sitede gösterilecek':'Gizli'));const thumb=make('div',undefined,'campaign-thumb');const src=campaignPhoto(c);if(src){const img=make('img');img.src=src;img.alt='';img.loading='lazy';thumb.append(img);}else thumb.textContent='Afiş yok';b.append(thumb,title,make('span','Düzenle ›'));return b;}));
 $('campaign-empty').hidden=!!data.campaigns.length;
 }
 function preview(src){$('preview').hidden=!src;$('photo-placeholder').hidden=!!src;if(src)$('preview').src=src;else $('preview').removeAttribute('src');}
 function openProduct(id=null){
 if(busy||!data)return;productId=id;pending=null;processing=false;const p=id===null?null:findProduct(id);const pr=p?priceOf(id):{};
 $('editor-title').textContent=p?'Ürünü düzenle':'Yeni ürün';$('name').value=p?.[2]||'';$('brand').value=p?.[1]||'';$('desc').value=p?.[4]||'';
 $('cat').replaceChildren(...data.categories.map(c=>new Option(c,c)));$('cat').value=p?.[3]||data.categories[0];
 $('price').value=pr.regular??'';$('sale').value=pr.sale??'';$('photo').value='';$('del').hidden=!p;$('product-error').textContent='';$('photo-status').textContent='Galeriden fotoğraf seçin. Otomatik olarak küçültülür.';
 preview(p?photoOf(id):'');editorBase=productSnapshot();$('editor').showModal();
 }
 function encode(bitmap,max,quality){const canvas=document.createElement('canvas'),factor=Math.min(1,max/Math.max(bitmap.width,bitmap.height));canvas.width=Math.max(1,Math.round(bitmap.width*factor));canvas.height=Math.max(1,Math.round(bitmap.height*factor));const ctx=canvas.getContext('2d');ctx.imageSmoothingQuality='high';ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);const uri=canvas.toDataURL('image/webp',quality);if(!uri.startsWith('data:image/webp;'))throw Error('Tarayıcınız WebP kaydını desteklemiyor.');return uri;}
 async function decode(file){if('createImageBitmap'in window){try{return await createImageBitmap(file)}catch{}}
 const url=URL.createObjectURL(file);try{const img=new Image();img.src=url;await img.decode();return img;}finally{URL.revokeObjectURL(url)}}
 $('photo').onchange=async()=>{const file=$('photo').files[0];if(!file)return;processing=true;$('save').disabled=true;$('photo-status').textContent='Fotoğraf hazırlanıyor…';let bitmap;
 try{bitmap=await decode(file);pending={small:encode(bitmap,540,.81),big:encode(bitmap,1440,.87)};preview(pending.small);$('photo-status').textContent='Fotoğraf hazır. Ürünü kaydedin.';}catch(e){$('photo-status').textContent='Fotoğraf açılamadı. JPG, PNG veya WebP deneyin.';}finally{bitmap?.close?.();processing=false;$('save').disabled=false;}
 };
 $('product-form').onsubmit=e=>{e.preventDefault();if(processing||busy)return;try{const name=clean($('name').value),brand=clean($('brand').value),cat=$('cat').value,desc=clean($('desc').value);if(!name||!cat)throw Error('Ürün adı ve kategori gerekli.');
 const regular=priceValue($('price').value),sale=priceValue($('sale').value);if(sale!==undefined&&(regular===undefined||sale>=regular))throw Error('Kampanyalı fiyat, satış fiyatından düşük olmalıdır.');
 const id=productId??uid();const p=findProduct(id);if(p)p.splice(1,4,brand,name,cat,desc);else data.products.unshift([id,brand,name,cat,desc]);
 if(regular!==undefined)data.prices[key(id)]={regular,...(sale===undefined?{}:{sale})};else delete data.prices[key(id)];
 if(brand&&!data.brands.includes(brand))data.brands.push(brand);
 if(pending){const path='urun-'+uid()+'.webp';changes.set(key(id),pending);data.images[key(id)]='assets/products/'+path;const meta=data.details[key(id)]||={};delete meta.viewport;delete meta.position;delete meta.sheet;meta.style='contain';meta.image='assets/detail/'+path;}
 pending=null;$('editor').close();updateLists();setDirty();status('Ürün kaydedildi. Siteye yayınlamayı unutmayın.');}
 catch(err){$('product-error').textContent=err.message;}
 };
 $('del').onclick=()=>{if(productId===null||!confirm('Bu ürün katalogdan kaldırılsın mı?'))return;const id=key(productId);data.products=data.products.filter(p=>key(p[0])!==id);delete data.images[id];delete data.details[id];delete data.prices[id];changes.delete(id);for(const c of data.campaigns){if(key(c.productId)===id)c.productId='';if(Array.isArray(c.productIds))c.productIds=c.productIds.filter(x=>key(x)!==id);}$('editor').close();updateLists();setDirty();status('Ürün kaldırıldı. Değişiklik henüz yayınlanmadı.');};
 function showCampaignPhoto(src){
 $('campaign-preview').hidden=!src;$('campaign-photo-placeholder').hidden=!!src;$('campaign-remove-image').hidden=!src;
 if(src)$('campaign-preview').src=src;else $('campaign-preview').removeAttribute('src');
 }
 function openCampaign(id=null){
 if(!data||busy)return;campaignId=id;campaignPending=null;campaignRemove=false;
 const c=data.campaigns.find(c=>c.id===id);$('campaign-editor-title').textContent=c?'Kampanyayı düzenle':'Yeni kampanya';
 $('campaign-title').value=c?.title||'';$('campaign-desc').value=c?.description||'';const selected=new Set((Array.isArray(c?.productIds)?c.productIds:[c?.productId]).map(key));$('campaign-product-search').value='';$('campaign-product').replaceChildren(...data.products.map(p=>{const label=make('label',undefined,'campaign-product-option');const input=make('input');input.type='checkbox';input.value=key(p[0]);input.checked=selected.has(input.value);input.onchange=countCampaignProducts;const name=make('span',[p[1],p[2]].filter(Boolean).join(' '));label.append(input,name);return label;}));countCampaignProducts();$('campaign-active').checked=c?.active??true;$('campaign-del').hidden=!c;$('campaign-error').textContent='';
 $('campaign-photo').value='';$('campaign-photo-status').textContent='Dikey, kare veya yatay afiş yükleyebilirsiniz. Görsel kırpılmaz.';showCampaignPhoto(campaignPhoto(c));
 campaignBase=campaignSnapshot();$('campaign-editor').showModal();
 }
 $('campaign-product-search').oninput=()=>{const q=$('campaign-product-search').value.toLocaleLowerCase('tr-TR').trim();for(const row of $('campaign-product').children)row.hidden=!row.textContent.toLocaleLowerCase('tr-TR').includes(q);};
 $('campaign-photo').onchange=async()=>{
 const file=$('campaign-photo').files[0];if(!file||processing||busy)return;
 processing=true;$('campaign-save').disabled=true;$('campaign-photo').disabled=true;$('campaign-remove-image').disabled=true;$('campaign-photo-status').textContent='Afiş hazırlanıyor…';let bitmap;
 try{bitmap=await decode(file);campaignPending=encode(bitmap,2000,.93);campaignRemove=false;showCampaignPhoto(campaignPending);$('campaign-photo-status').textContent='Afiş hazır. Kaydedip yayınlayın.';}
 catch(e){$('campaign-photo-status').textContent='Görsel açılamadı. JPG, PNG veya WebP deneyin.';}
 finally{bitmap?.close?.();processing=false;$('campaign-save').disabled=false;$('campaign-photo').disabled=false;$('campaign-remove-image').disabled=false;}
 };
 $('campaign-remove-image').onclick=()=>{if(processing||busy)return;campaignPending=null;campaignRemove=true;$('campaign-photo').value='';showCampaignPhoto('');$('campaign-photo-status').textContent='Afiş kaldırıldı. Kaydedip yayınlayın.';};
 $('campaign-form').onsubmit=e=>{
 e.preventDefault();if(processing||busy)return;const title=clean($('campaign-title').value);if(!title){$('campaign-error').textContent='Başlık gerekli.';return;}
 const previous=data.campaigns.find(c=>c.id===campaignId);
 const c={...previous,id:campaignId??uid(),title,description:clean($('campaign-desc').value),productIds:selectedCampaignProducts(),productId:selectedCampaignProducts()[0]||'',active:$('campaign-active').checked};
 if(campaignPending){c.image='assets/campaigns/afis-'+uid()+'.webp';campaignChanges.set(c.id,{path:c.image,uri:campaignPending});}
 else if(campaignRemove){delete c.image;campaignChanges.delete(c.id);}
 const i=data.campaigns.findIndex(x=>x.id===c.id);if(i<0)data.campaigns.unshift(c);else data.campaigns[i]=c;
 campaignPending=null;campaignRemove=false;$('campaign-editor').close();setDirty();renderCampaigns();status('Kampanya kaydedildi. Yayınlayınca sitede görünür.');
 };
 $('campaign-del').onclick=()=>{if(processing||busy||!confirm('Kampanya kaldırılsın mı?'))return;campaignChanges.delete(campaignId);data.campaigns=data.campaigns.filter(c=>c.id!==campaignId);$('campaign-editor').close();setDirty();renderCampaigns();status('Kampanya kaldırıldı.');};
 $('apply').onclick=()=>{const cats=lines('cats'),brands=lines('brands');if(!cats.length){status('En az bir kategori gerekli.');return;}const old=data.categories;for(const p of data.products)if(!cats.includes(p[3]))p[3]=cats[old.indexOf(p[3])]||cats[0];data.categories=cats;data.brands=[...new Set([...brands,...data.products.map(p=>p[1]).filter(Boolean)])];updateLists();setDirty();status('Başlıklar kaydedildi.');};
 $('search').oninput=$('filter').onchange=()=>data&&renderProducts();$('add').onclick=()=>openProduct();$('campaign-add').onclick=()=>openCampaign();
 document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{document.querySelectorAll('[data-tab]').forEach(t=>{t.setAttribute('aria-selected',String(t===b));$(t.dataset.tab).hidden=t!==b;});});
 $('publish').onclick=()=>{if(!dirty||busy)return;$('token').value='';$('publish-error').textContent='';$('publish-dialog').showModal();};
 async function publish(token){
 async function github(path,method='GET',body){const response=await fetch(api+path,{method,cache:'no-store',headers:{Authorization:'Bearer '+token,Accept:'application/vnd.github+json','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)});
 if(!response.ok){const s=response.status;if(s===401||s===403)throw Error('Yayın anahtarı geçersiz veya yazma yetkisi yok.');if(s===409||s===422)throw Error('Depo değişmiş olabilir. Tekrar denemeden önce güncel durumu kontrol edin.');throw Error('GitHub işlemi başarısız ('+s+'). Bağlantıyı kontrol edip tekrar deneyin.');}return response.json();}
 const head=await github('/commits/main');const file=await github('/contents/catalog.json?ref='+head.sha);
 const raw=Uint8Array.from(atob(file.content),c=>c.charCodeAt(0));
 if(JSON.stringify(JSON.parse(new TextDecoder().decode(raw)))!==original)throw Error('Katalog başka bir yerde güncellenmiş. Yayınlamadan önce güncel kataloğu kontrol edin; mevcut taslağınız korunuyor.');
 const tree=[];for(const [id,pair]of changes){for(const [path,uri]of [[data.images[id],pair.small],[data.details[id].image,pair.big]]){const blob=await github('/git/blobs','POST',{content:uri.split(',')[1],encoding:'base64'});tree.push({path,mode:'100644',type:'blob',sha:blob.sha});}}
 for(const [id,entry] of campaignChanges){const c=data.campaigns.find(c=>c.id===id);if(!c||c.image!==entry.path)continue;const blob=await github('/git/blobs','POST',{content:entry.uri.split(',')[1],encoding:'base64'});tree.push({path:entry.path,mode:'100644',type:'blob',sha:blob.sha});}
 tree.push({path:'catalog.json',mode:'100644',type:'blob',content:JSON.stringify(data,null,2)+'\n'});
 const next=await github('/git/trees','POST',{base_tree:head.commit.tree.sha,tree});const commit=await github('/git/commits','POST',{message:'Mağaza kataloğunu güncelle',tree:next.sha,parents:[head.sha]});
 await github('/git/refs/heads/main','PATCH',{sha:commit.sha,force:false});
 original=JSON.stringify(data);changes.clear();for(const entry of campaignChanges.values())campaignPreviewCache.set(entry.path,entry.uri);campaignChanges.clear();dirty=false;sync();
 }
 $('publish-form').onsubmit=async e=>{e.preventDefault();if(busy)return;const token=clean($('token').value);if(!token)return;busy=true;$('confirm-publish').disabled=true;$('token').disabled=true;$('publish-error').textContent='';status('Değişiklikler yayınlanıyor…');
 try{await publish(token);$('publish-dialog').close();status('Yayınlama başarılı. GitHub Pages birkaç dakika içinde güncellenebilir.');}
 catch(err){$('publish-error').textContent=err.message||'Yayınlama başarısız.';status('Yayınlama tamamlanamadı; taslağınız korunuyor.');}
 finally{busy=false;$('token').value='';$('token').disabled=false;$('confirm-publish').disabled=false;sync();}
 };
 window.addEventListener('beforeunload',e=>{if(dirty){e.preventDefault();e.returnValue='';}});
 async function init(){try{const response=await fetch('catalog.json?v='+Date.now(),{cache:'no-store'});if(!response.ok)throw Error();data=await response.json();if(!Array.isArray(data.products)||!Array.isArray(data.categories)||!data.categories.length)throw Error();original=JSON.stringify(data);data.images||={};data.details||={};data.brands||=[];data.prices||={};data.campaigns||=[];updateLists();status('Katalog hazır.');}catch{status('Katalog yüklenemedi. Bağlantınızı kontrol edip sayfayı yenileyin.');document.querySelectorAll('button').forEach(b=>b.disabled=true);}}
 init();
})();

