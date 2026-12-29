'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const {search, cat, brand, grid, viewer, zoomed} = Object.fromEntries(
    ['search', 'cat', 'brand', 'grid', 'viewer', 'zoomed'].map(id => [id, $(id)])
  );
  const pageSize = 12;
  const money = n => new Intl.NumberFormat("tr-TR", {style:"currency",currency:"TRY"}).format(n);
  const validPrice = n => typeof n === "number" && Number.isFinite(n) && n >= 0;
  function showPrice(el, price = {}) { el.replaceChildren(); if (validPrice(price.regular)) { if (validPrice(price.sale) && price.sale < price.regular) el.append(make("s",money(price.regular)), make("strong",money(price.sale))); else el.append(make("strong",money(price.regular))); } else el.textContent = "Fiyat için teklif alın"; }
  let items = [], limit = pageSize;
  const whatsapp = message => 'https://wa.me/905313854787?text=' + encodeURIComponent(message);
  const label = item => [item.brand, item.name].filter(Boolean).join(' ');
  const quote = item => whatsapp('Merhaba, ' + label(item) + ' için ' +
    (item.brand ? '' : 'marka, ') + 'fiyat ve stok bilgisi alabilir miyim?');
  const words = value => value.toLocaleLowerCase('tr-TR')
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/ı/g, 'i').split(/[^a-z0-9]+/).filter(Boolean);
  const normalize = value => words(value).join('');
  const make = (tag, text) => {
    const el = document.createElement(tag);
    if (text) el.textContent = text;
    return el;
  };
  // Only accept site assets. Catalog text is inserted through textContent.
  function asset(path) {
    return typeof path === 'string' && /^assets\/[a-zA-Z0-9_/-]+\.(webp|png|jpe?g|avif)$/i.test(path) ? path : '';
  }
  function entry(row, data) {
    const [id, maker, name, category, description] = row;
    const brand = (maker || '').trim().replace(/^Formlabs 4$/i, 'Formlabs');
    const meta = data.details?.[id] || {};
    const thumb = asset(data.images?.[id]);
    const item = {
      id, brand, name, category, description, meta, thumb, price: data.prices?.[id] || {},
      full: asset(meta.image) || thumb,
      tag: brand || meta.type || category
    };
    item.words = words([brand, name, category, description, meta.type, ...Object.values(meta.facts || {})].join(' '));
    item.query = item.words.join('');
    if (item.brand === 'Mask3D Systems') item.words.push('3d');
    return item;
  }
  function filters(data) {
    // Derive both lists from published products so empty groups disappear automatically.
    const groups = new Set(items.map(i => i.category).filter(Boolean));
    const categories = [...new Set([...(data.categories || []), ...groups])].filter(c => groups.has(c));
    const brands = [...new Set(items.map(i => i.brand).filter(Boolean))].sort((a,b) => a.localeCompare(b, 'tr'));
    cat.replaceChildren(new Option('Tüm kategoriler', ''), ...categories.map(c => new Option(c,c)));
    brand.replaceChildren(new Option('Tüm markalar', ''), ...brands.map(b => new Option(b,b)));
    $('categorybar').replaceChildren(...['', ...categories].map(value => {
      const button = make('button');
      button.type = 'button';
      button.value = value;
      if (!value) {
        const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
        const use = document.createElementNS(icon.namespaceURI, 'use');
        use.setAttribute('href', '#gridicon');
        icon.append(use);
        button.append(icon);
      }
      button.append(value || 'Tümü');
      button.onclick = () => { cat.value = value; selectFilter(cat); };
      return button;
    }));
  }
  function selectFilter(changed) {
    if (cat.value && brand.value && !items.some(i => i.category === cat.value && i.brand === brand.value)) {
      (changed === cat ? brand : cat).value = '';
    }
    refresh();
  }
  // Keep cards below the next screen out of the first network burst.
  const previews = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      for (const img of target.querySelectorAll('img[data-path]')) {
        img.src = img.dataset.path;
        img.removeAttribute('data-path');
      }
      previews.unobserve(target);
    }
  }, {rootMargin:'300px 0px'}) : null;
  function photoImage(src, alt) {
    const img = new Image();
    img.loading = 'lazy';
    img.decoding = 'async';
    img.alt = alt;
    if (previews) img.dataset.path = src;
    else img.src = src;
    return img;
  }
  // Display selected rectangles of the supplied 1536 px wide catalogs, without resampling the detailed sheet.
  function previewSlice(item, role, rect) {
    const [x,y,w,h] = rect;
    const cut = make('span');
    cut.className = 'slice ' + role;
    cut.style.aspectRatio = w + '/' + h;
    const img = photoImage(item.thumb, role === 'bottle' ? label(item) : '');
    img.style.width = (1536 / w * 100) + '%';
    img.style.left = (-x / w * 100) + '%';
    img.style.top = (-y / h * 100) + '%';
    cut.append(img);
    return cut;
  }
  function card(item) {
    const el = $('product').content.firstElementChild.cloneNode(true);
    const photo = el.querySelector('.photo');
    const name = label(item);
    const title = el.querySelector('.title');
    const detail = el.querySelector('.detail');
    const offer = el.querySelector('.offer');
    const {viewport, style, position} = item.meta;
    el.dataset.product = item.id;
    if (item.thumb && viewport?.bottle) {
      photo.classList.add('resin');
      photo.append(previewSlice(item, 'bottle', viewport.bottle));
      if (viewport.sample) photo.append(previewSlice(item, 'sample', viewport.sample));
    } else if (item.thumb) {
      if (style) photo.classList.add(style);
      const img = photoImage(item.thumb, name);
      if (position) img.style.objectPosition = position;
      photo.append(img);
    } else {
      photo.append(make('span', item.tag));
    }
    if (item.thumb) previews?.observe(photo);
    el.querySelector('.brand').textContent = item.tag;
    title.textContent = item.name;
    const desc = el.querySelector('p');
    desc.textContent = item.description || item.category;
    const price = make('div'); price.className = 'catalog-price'; showPrice(price,item.price); desc.after(price);
    for (const trigger of [photo, title, detail]) {
      trigger.setAttribute('aria-label', name + ' ürününü incele');
      trigger.onclick = () => openItem(item);
    }
    offer.href = quote(item);
    offer.setAttribute('aria-label', name + ' için WhatsApp üzerinden teklif al');
    return el;
  }
  function render(append = false) {
    const tokens = words(search.value);
    const query = tokens.join('');
    const exactBrand = query && items.some(item => [normalize(item.brand), normalize(item.brand).replace(/systems$/, '')].includes(query));
    const matches = items.filter(item =>
      (!cat.value || item.category === cat.value) &&
      (!brand.value || item.brand === brand.value) &&
      (exactBrand ? normalize(item.brand).startsWith(query) : tokens.every(t => item.words.some(w => w.startsWith(t)) || (t.length > 3 && item.query.includes(t)))));
    const first = append ? grid.childElementCount : 0;
    if (!append && previews) {
      previews.disconnect();
      if (document.querySelector('.about img[data-path]')) previews.observe($('hakkimizda'));
    }
    const fragment = document.createDocumentFragment();
    matches.slice(first, limit).forEach(item => fragment.append(card(item)));
    if (append) grid.append(fragment);
    else grid.replaceChildren(fragment);
    $('count').textContent = matches.length + ' ürün';
    $('empty').hidden = matches.length !== 0;
    $('more').hidden = matches.length <= limit;
    $('loaded').textContent = matches.length + ' üründen ' + grid.childElementCount + ' tanesi gösteriliyor';
    $('filter-state').hidden = !(cat.value || brand.value || search.value.trim());
    $('current').textContent = [brand.value, cat.value, search.value.trim() && '“' + search.value.trim() + '”'].filter(Boolean).join(' · ');
    for (const button of $('categorybar').children) {
      button.setAttribute('aria-pressed', String(button.value === cat.value));
    }
    if (append) grid.children[first]?.querySelector('.photo').focus({preventScroll:true});
  }
  function refresh() { limit = pageSize; render(); }
  cat.onchange = () => selectFilter(cat);
  brand.onchange = () => selectFilter(brand);
  search.oninput = refresh;
  $('load-more').onclick = () => { limit += pageSize; render(true); };
  $('resetFilters').onclick = $('clear-empty').onclick = () => {
    search.value = cat.value = brand.value = '';
    refresh();
    search.focus({preventScroll:true});
  };
  function openItem(item) {
    $('large-brand').textContent = [item.tag, item.category].filter((s,i,a) => a.indexOf(s) === i).join(' · ');
    $('large-name').textContent = item.name;
    $('zoom').hidden = !item.full;
    if (item.full) {
      $('large').src = item.full;
      $('large').alt = label(item) + (item.meta.sheet ? ' ürün föyü' : '');
    }
    $('description').textContent = item.description;
    if ($('large-price')) showPrice($('large-price'),item.price);
    $('request').href = quote(item);
    const facts = {...item.meta.facts};
    if (!item.brand) facts['Üretici markası'] = 'WhatsApp teklifinde marka ve stok bilgisini birlikte isteyin.';
    $('facts').replaceChildren(...Object.entries(facts).map(([key,value]) => {
      const group = make('div');
      group.append(make('dt', key), make('dd', value));
      return group;
    }));
    const source = item.meta.source || '';
    $('source').hidden = !/^https:\/\/(?:formlabs\.com|turkey\.nsk-dental\.com)\//.test(source);
    if (!$('source').hidden) $('source').href = source;
    viewer.showModal();
    viewer.querySelector('.dialog-body').scrollTop = 0;
  }
  const pan = zoomed.querySelector('.pan');
  function fitImage(fit) {
    pan.classList.toggle('fit', fit);
    $('scale').textContent = fit ? 'Büyüt' : 'Ekrana sığdır';
    $('scale').setAttribute('aria-pressed', String(!fit));
    pan.scrollTo(0,0);
  }
  $('zoom').onclick = () => {
    $('fullsize').src = $('large').src;
    $('fullsize').alt = $('large').alt;
    zoomed.showModal();
    fitImage(false);
  };
  $('scale').onclick = $('fullsize').onclick = () => fitImage(!pan.classList.contains('fit'));
  $('close-zoom').onclick = () => zoomed.close();
  $('close-viewer').onclick = () => viewer.close();
  viewer.onclick = e => {
    const rect = viewer.getBoundingClientRect();
    if (e.target === viewer && (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom)) viewer.close();
  };
  const toggle = document.querySelector('.menu-toggle');
  function menu(open) {
    toggle.setAttribute('aria-expanded',String(open));
    toggle.setAttribute('aria-label',open ? 'Menüyü kapat' : 'Menüyü aç');
    toggle.querySelector('use').setAttribute('href',open ? '#close' : '#menu');
  }
  toggle.onclick = () => menu(toggle.getAttribute('aria-expanded') !== 'true');
  document.addEventListener('click', e => {
    if (!toggle.contains(e.target) && toggle.getAttribute('aria-expanded') === 'true') menu(false);
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') { menu(false); toggle.focus(); }
  });
  $('contactform').onsubmit = e => {
    e.preventDefault();
    const titles = {ad:'Ad soyad', telefon:'Telefon', eposta:'E-posta', sirket:'Şirket', konu:'Konu', mesaj:'Mesaj'};
    const lines = [...new FormData(e.currentTarget)].filter(([,v]) => v.trim()).map(([k,v]) => titles[k] + ': ' + v.trim());
    location.href = whatsapp(lines.join('\n'));
  };
  const campaignPage = document.body.classList.contains('campaign-page');
  function campaignProducts(c) {
    const ids = Array.isArray(c.productIds) ? c.productIds : [c.productId];
    return [...new Set(ids.map(String))].map(id => items.find(i => String(i.id) === id)).filter(Boolean);
  }
  function campaignLink(c) { return 'kampanyalar.html?kampanya=' + encodeURIComponent(c.id); }
  function campaignVisual(item) {
    const tile = make('div'); tile.className='campaign-tile';
    const img = make('img'); img.src=item.thumb; img.alt=label(item); img.decoding='async';
    if(item.thumb) tile.append(img);
    tile.append(make('span',label(item))); return tile;
  }
  function renderCampaigns(data) {
    const container = $('public-campaigns');
    if (!container) return;
    const campaigns = (Array.isArray(data.campaigns) ? data.campaigns : []).filter(c => c && c.active === true && typeof c.title === 'string' && c.title.trim());
    const selected = new URLSearchParams(location.search).get('kampanya');
    const visible = campaignPage && selected ? campaigns.filter(c=>String(c.id)===selected) : campaigns;
    container.replaceChildren();
    if(!visible.length) {
      const msg=make('article');msg.className='campaign-banner';
      const copy=make('div');copy.className='campaign-copy';copy.append(make('h3',selected?'Kampanya bulunamadı':'Yeni kampanyalar yakında'),make('p','Güncel fiyat ve stok bilgisi için bize ulaşın.'));
      const link=make('a',selected?'Tüm kampanyalar':'WhatsApp’tan bilgi al');link.className='btn primary';link.href=selected?'kampanyalar.html':whatsapp('Merhaba, güncel kampanyalar hakkında bilgi alabilir miyim?');copy.append(link);msg.append(copy);container.append(msg);return;
    }
    for(const c of visible){
      const products=campaignProducts(c),poster=asset(c.image);
      if(campaignPage){
        const section=make('section');section.className='campaign-detail';
        const intro=make('div');intro.className='campaign-detail-intro';intro.append(make('h3',c.title));
        if(c.description)intro.append(make('p',c.description));
        const contact=make('a','Kampanya için teklif al');contact.className='btn primary';contact.href=whatsapp('Merhaba, '+c.title+' kampanyası hakkında bilgi alabilir miyim?');contact.target='_blank';contact.rel='noopener noreferrer';intro.append(contact);section.append(intro);
        if(poster){const link=make('a');link.href=poster;link.target='_blank';link.rel='noopener noreferrer';link.className='campaign-detail-poster';const img=make('img');img.src=poster;img.alt=c.title+' kampanya afişi';link.append(img);section.append(link);}
        if(products.length){const group=make('div');group.className='grid campaign-products';products.forEach(item=>group.append(card(item)));section.append(make('h4','Kampanyadaki ürünler'),group);}
        container.append(section);
      }else{
        const link=make('a');link.className='campaign-feature';link.href=campaignLink(c);link.setAttribute('aria-label',c.title+' kampanyasını incele');
        const copy=make('div');copy.className='campaign-feature-copy';copy.append(make('span','KAMPANYA'),make('h3',c.title));
        if(c.description)copy.append(make('p',c.description));
        const action=make('span','Kampanyayı incele →');action.className='campaign-feature-cta';copy.append(action);link.append(copy);
        const visual=make('div');visual.className='campaign-feature-visual';
        if(poster){const img=make('img');img.src=poster;img.alt=c.title+' kampanya afişi';img.className='campaign-feature-poster';visual.append(img);}
        else products.slice(0,4).forEach(item=>visual.append(campaignVisual(item)));
        if(visual.childElementCount)link.append(visual);else link.classList.add('campaign-no-visual');
        container.append(link);
      }
    }
  }
  async function init() {
    $('failed').hidden = true;
    $('count').textContent = 'Yükleniyor…';
    try {
      const response = await fetch('catalog.json?v='+Date.now(), {cache:'no-cache'});
      if (!response.ok) throw Error('HTTP ' + response.status);
      const data = await response.json();
      items = data.products.map(p => entry(p, data));
      filters(data);
      refresh();
      renderCampaigns(data);
      const featured = items.find(i => i.id === 745);
      if (featured) {
        $('feature').disabled = false;
        $('feature').onclick = () => openItem(featured);
      } else document.querySelector('.stage').hidden = true;
    } catch (error) {
      $('count').textContent = '';
      if (!about.src) about.src = about.dataset.path;
      $('failed').hidden = false;
      console.error('Katalog yüklenemedi', error);
    }
  }
  const about = document.querySelector('.about img');
  if (!previews) about.src = about.dataset.path;
  $('retry').onclick = init;
  init();
})();

