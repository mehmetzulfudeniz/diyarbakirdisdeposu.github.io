'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const api = 'https://api.github.com/repos/mehmetzulfudeniz/diyarbakirdisdeposu.github.io';
  const changes = new Map();
  const unique = a => [...new Set(a.map(v => v.trim()).filter(Boolean))];
  const lines = id => unique($(id).value.split('\n'));
  let data, original, index = 0, pending = null;
  const status = (text, focus = false) => {
    $('status').textContent = text;
    if (focus) $('status').focus();
  };
  function disabled(value) {
    document.querySelectorAll('button,select,textarea,input').forEach(e => e.disabled = value);
  }
  function preview(path) {
    $('preview').hidden = !path;
    if (path) $('preview').src = path;
    else $('preview').removeAttribute('src');
  }
  function selectItem() {
    pending = null;
    const [id,brand,name,cat,desc] = data.products[index] || ['','','','',''];
    $('brand').value = brand || '';
    $('name').value = name;
    $('cat').value = cat;
    $('desc').value = desc;
    $('photo').value = '';
    preview(changes.get(id)?.small || data.images[id]);
  }
  function refresh() {
    $('cats').value = data.categories.join('\n');
    data.brands = unique([...data.brands, ...data.products.map(p => p[1] || '')]).sort((a,b) => a.localeCompare(b,'tr'));
    $('brands').value = data.brands.join('\n');
    $('options').replaceChildren(...data.brands.map(b => new Option(b,b)));
    $('items').replaceChildren(...data.products.map((p,i) => new Option([p[1], p[2]].filter(Boolean).join(' '),i)));
    $('cat').replaceChildren(...data.categories.map(c => new Option(c,c)));
    index = Math.max(0, Math.min(index, data.products.length - 1));
    $('items').value = index;
    selectItem();
  }
  async function init() {
    disabled(true);
    const response = await fetch('catalog.json', {cache:'no-store'});
    if (!response.ok) throw Error('Katalog yüklenemedi. Sayfayı yenileyin.');
    data = await response.json();
    original = JSON.stringify(data);
    data.images ||= {};
    data.details ||= {};
    disabled(false);
    refresh();
    status('Katalog hazır');
  }
  $('items').onchange = () => { index = Number($('items').value); selectItem(); };
  $('apply').onclick = () => {
    const cats = lines('cats'), old = data.categories;
    if (!cats.length) return status('En az bir kategori gerekli.');
    for (const p of data.products) {
      if (!cats.includes(p[3])) p[3] = cats[old.indexOf(p[3])] || cats[0];
    }
    data.categories = cats;
    data.brands = lines('brands');
    refresh();
    status('Başlıklar düzenlendi. Yayınlayınca sitede görünür.');
  };
  $('add').onclick = () => {
    data.products.push([String(Date.now()),'','Yeni ürün',data.categories[0],'']);
    index = data.products.length - 1;
    refresh();
    $('name').select();
  };
  $('del').onclick = () => {
    const row = data.products[index];
    if (!row || !confirm(row[2] + ' ürünü katalogdan kaldırılsın mı?')) return;
    const [id] = row;
    changes.delete(id);
    delete data.details[id];
    delete data.images[id];
    data.products.splice(index,1);
    refresh();
  };
  // Keep local previews in memory only. The public catalog always contains file paths.
  function encode(bitmap, max, quality) {
    const canvas = document.createElement('canvas');
    const factor = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    canvas.width = Math.max(1, Math.round(bitmap.width * factor));
    canvas.height = Math.max(1, Math.round(bitmap.height * factor));
    const ctx = canvas.getContext('2d');
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(bitmap,0,0,canvas.width,canvas.height);
    const uri = canvas.toDataURL('image/webp',quality);
    if (!uri.startsWith('data:image/webp;')) throw Error('Tarayıcınız WebP kaydını desteklemiyor. Güncel Chrome veya Edge kullanın.');
    return uri;
  }
  $('photo').onchange = async () => {
    const file = $('photo').files[0];
    if (!file) return;
    disabled(true);
    let bitmap;
    try {
      bitmap = await createImageBitmap(file);
      pending = {small:encode(bitmap,540,0.81), big:encode(bitmap,1440,0.87)};
      preview(pending.small);
    } catch (err) {
      selectItem();
      alert(err.message || 'Fotoğraf okunamadı.');
    } finally {
      bitmap?.close();
      disabled(false);
    }
  };
  $('save').onclick = () => {
    const row = data.products[index];
    if (!row || !$('name').value.trim()) return alert('Ürün adı gerekli.');
    row.splice(1, 4, $('brand').value.trim(), $('name').value.trim(), $('cat').value, $('desc').value.trim());
    if (pending) {
      const id = row[0], file = 'urun-' + Date.now() + '-' + index + '.webp';
      changes.set(id, pending);
      data.images[id] = 'assets/products/' + file;
      const meta = data.details[id] ||= {};
      delete meta.viewport;
      delete meta.position;
      delete meta.sheet;
      meta.style = 'contain';
      meta.image = 'assets/detail/' + file;
    }
    refresh();
    status('Ürün kaydedildi. Siteyi güncellemek için yayınlayın.');
  };
  // Publish the images and JSON in one commit. Reject stale data or a newer branch tip.
  async function publish(token) {
    async function github(path, method = 'GET', body = null) {
      const response = await fetch(api + path, {
        method, cache:'no-store',
        headers:{Authorization:'Bearer ' + token,Accept:'application/vnd.github+json','Content-Type':'application/json'},
        body:body ? JSON.stringify(body) : undefined
      });
      if (!response.ok) throw Error('GitHub işlemi tamamlanamadı (' + response.status + '). Erişim yetkisini ve güncel katalog sürümünü kontrol edin.');
      return response.json();
    }
    const head = await github('/commits/main');
    const file = await github('/contents/catalog.json?ref=' + head.sha);
    const raw = Uint8Array.from(atob(file.content), c => c.charCodeAt(0));
    if (JSON.stringify(JSON.parse(new TextDecoder().decode(raw))) !== original) {
      throw Error('Katalog siz düzenlerken değişmiş. Değişikliklerinizin bir kopyasını alıp sayfayı yenileyin.');
    }
    const tree = [];
    for (const [id, pair] of changes) {
      for (const [path, uri] of [[data.images[id],pair.small],[data.details[id].image,pair.big]]) {
        const blob = await github('/git/blobs', 'POST', {content:uri.split(',')[1],encoding:'base64'});
        tree.push({path, mode:'100644', type:'blob', sha:blob.sha});
      }
    }
    tree.push({path:'catalog.json', mode:'100644', type:'blob', content:JSON.stringify(data,null,2) + '\n'});
    const next = await github('/git/trees','POST',{base_tree:head.commit.tree.sha, tree});
    const commit = await github('/git/commits','POST',{message:'Ürün kataloğunu güncelle', tree:next.sha, parents:[head.sha]});
    await github('/git/refs/heads/main', 'PATCH', {sha:commit.sha, force:false});
    original = JSON.stringify(data);
    changes.clear();
  }
  $('publish').onclick = async () => {
    const token = $('token').value.trim();
    if (!token) return status('GitHub erişim anahtarı gerekli.',true);
    if (pending || data.products.some(p => !p[2] || p[2] === 'Yeni ürün')) return status('Önce ürün bilgilerini kaydedin.',true);
    disabled(true);
    status('Katalog ve fotoğraflar yayınlanıyor…',true);
    try {
      await publish(token);
      status('GitHub kaydı başarılı. Site birkaç dakika içinde güncellenir.',true);
    } catch (err) {
      status(err.message,true);
    } finally {
      $('token').value = '';
      disabled(false);
    }
  };
  init().catch(err => status(err.message));
})();
