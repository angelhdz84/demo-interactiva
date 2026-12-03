    (() => {
      const DATA = window.DATA ?? JSON.parse(document.getElementById('tutorial-data').textContent);
      const SCENES = DATA.scenes;
      const $ = (id) => document.getElementById(id);
      const stage = $('stage');
      const world = $('scene-world');
      const cursor = $('cursor');
      const hotspot = $('hotspot');
      const overlays = $('overlays');
      const callout = $('callout');
      const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      const imgs = [$('scene-image'), $('scene-image-next')];
      let front = 0;
      const state = { index: 0, mode: 'demo', playing: false, speed: 1, token: 0, hotspots: true, completed: new Set(), wrongClicks: 0, query: '', role: '' };
      let timers = [];
      const STORE = 'jsm-tutorial:' + (DATA.dataset || DATA.project);

      const VW = (DATA.viewport && DATA.viewport.width) || 1280;
      const VH = (DATA.viewport && DATA.viewport.height) || 720;
      const pct = (rect, key) => ({ left: rect.x / VW * 100, top: rect.y / VH * 100, width: rect.w / VW * 100, height: rect.h / VH * 100 })[key];
      const place = (el, rect) => {
        el.style.left = pct(rect, 'left') + '%';
        el.style.top = pct(rect, 'top') + '%';
        el.style.width = pct(rect, 'width') + '%';
        el.style.height = pct(rect, 'height') + '%';
      };
      const esc = (v) => String(v).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
      const sleep = (ms) => new Promise((resolve) => { const id = setTimeout(resolve, ms / state.speed); timers.push(id); return id; });
      const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };
      const scene = () => SCENES[state.index];
      const actionLabel = { goto: 'Navegar', type: 'Escribir', click: 'Hacer clic', focus: 'Observar', done: 'Completado' };
      const chapterOf = (i) => DATA.chapters.find((c) => SCENES[i] && SCENES[i].chapter === c.title) || DATA.chapters[0];
      const ICON = {
        play: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 3l14 9-14 9V3z"/></svg>',
        pause: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>',
        check: '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5"/></svg>'
      };

      // Fundido entre capturas: la nueva entra desde abajo, la anterior se apaga.
      function showSceneImage(s) {
        const incoming = imgs[1 - front];
        const outgoing = imgs[front];
        if (incoming.getAttribute('src') !== s.image) incoming.src = s.image;
        incoming.alt = `Captura de ${s.title}`;
        front = 1 - front;
        incoming.classList.add('is-front');
        outgoing.classList.remove('is-front');
      }

      function fadeStepText() {
        if (reduced) return;
        for (const el of [document.querySelector('.step-content'), $('stage-caption')]) {
          if (!el) continue;
          el.classList.remove('scene-text-in');
          void el.offsetWidth;
          el.classList.add('scene-text-in');
        }
      }

      function toast(message, tone = '') {
        const el = $('toast');
        el.textContent = message;
        el.className = 'toast show ' + tone;
        clearTimeout(el._timer);
        el._timer = setTimeout(() => el.className = 'toast', 2600);
      }

      function matchesFilter(s) {
        if (state.role && s.role !== state.role) return false;
        const q = state.query.trim().toLowerCase();
        if (!q) return true;
        return `${s.title} ${s.text} ${s.hint}`.toLowerCase().includes(q);
      }

      function renderChapters() {
        const abiertos = DATA.chapters.filter((c) => SCENES.some((s) => s.chapter === c.title && matchesFilter(s)));
        $('chapter-list').innerHTML = DATA.chapters.map((chapter, i) => {
          if (!abiertos.includes(chapter)) return '';
          const current = scene().chapter === chapter.title;
          const done = state.index >= chapter.start + chapter.count;
          return `<button class="chapter ${current ? 'active' : ''} ${done ? 'done' : ''}" data-chapter="${i}">
            <span class="chapter-num">${done ? ICON.check : String(i + 1).padStart(2, '0')}</span>
            <strong>${esc(chapter.goal)}</strong><small>${esc(chapter.role)} · ${chapter.count} pasos</small>
            <span class="chapter-bar"><i style="width:${done ? 100 : current ? 35 : 0}%"></i></span>
          </button>`;
        }).join('');
        $('chapter-list').querySelectorAll('[data-chapter]').forEach((btn) => btn.addEventListener('click', () => goTo(DATA.chapters[Number(btn.dataset.chapter)].start)));
      }

      function renderTimeline() {
        const visibles = SCENES.map((s, i) => ({ s, i })).filter(({ s }) => matchesFilter(s));
        $('timeline').innerHTML = visibles.map(({ s, i }) => `<button class="thumb ${i === state.index ? 'active' : ''} ${state.completed.has(i) ? 'done' : ''}" data-scene="${i}" aria-label="Ir al paso ${i + 1}: ${esc(s.title)}">
          <span class="thumb-img"><img src="${s.image}" alt="" loading="lazy"><span class="thumb-n">${i + 1}</span></span>
          <span class="thumb-label">${esc(s.title)}</span>
        </button>`).join('');
        $('timeline').querySelectorAll('[data-scene]').forEach((btn) => btn.addEventListener('click', () => goTo(Number(btn.dataset.scene))));
        const vacio = visibles.length === 0;
        $('timeline-empty').hidden = !vacio;
        $('timeline').hidden = vacio;
        const active = $('timeline').querySelector('.active');
        // Desplaza solo la tira de miniaturas: con scrollIntoView la página entera saltaba.
        if (active) {
          const tl = $('timeline');
          const left = active.offsetLeft - (tl.clientWidth - active.clientWidth) / 2;
          tl.scrollTo({ left, behavior: reduced ? 'auto' : 'smooth' });
        }
        $('timeline-status').textContent = state.query || state.role
          ? `${visibles.length} de ${SCENES.length}`
          : `${state.index + 1} de ${SCENES.length}`;
      }

      function refreshLists() {
        renderChapters();
        renderTimeline();
      }

      function updateProgress() {
        const value = Math.round((state.completed.size / SCENES.length) * 100);
        $('progress-label').textContent = value + '%';
        $('progress-ring').setAttribute('aria-label', `Progreso del tutorial: ${value}%`);
        $('progress-circle').style.strokeDashoffset = String(113.1 * (1 - value / 100));
      }

      // Se marca el paso al terminarlo, no al abrirlo.
      function finishStep() {
        state.completed.add(state.index);
        updateProgress();
      }

      function saveResume() {
        try { localStorage.setItem(STORE, String(state.index)); } catch { /* sin almacenamiento: seguimos */ }
      }

      let hashLock = false;
      function writeHash() {
        const target = `#paso-${state.index + 1}`;
        if (location.hash === target) return;
        hashLock = true;
        try { location.hash = target; } catch { /* file:// sin historial */ }
        setTimeout(() => { hashLock = false; }, 0);
      }
      function readHash() {
        const m = /^#paso-(\d+)$/.exec(location.hash);
        return m ? Number(m[1]) - 1 : null;
      }

      function renderOverlays(s) {
        overlays.innerHTML = '';
        s.overlays.forEach((o, i) => {
          const el = document.createElement('div');
          el.className = 'field-overlay ' + o.kind + (o.editable ? ' editing' : '');
          el.dataset.index = i;
          place(el, o.rect);
          const initial = o.value ? (o.kind === 'password' ? '•'.repeat(o.value.length) : o.value) : '';
          el.innerHTML = `<span class="field-value">${esc(initial)}</span>${o.editable ? '<i class="caret"></i>' : ''}`;
          overlays.appendChild(el);
        });
      }

      function renderScene() {
        clearTimers();
        state.playing = false;
        state.wrongClicks = 0;
        const s = scene();
        showSceneImage(s);
        $('step-count').textContent = 'Paso ' + String(state.index + 1).padStart(2, '0');
        $('action-badge').textContent = actionLabel[s.action];
        $('step-title').textContent = s.title;
        $('step-text').textContent = s.text;
        $('step-hint').textContent = s.hint;
        $('step-expected').textContent = s.expected;
        $('stage-caption').textContent = `Paso ${state.index + 1} · ${s.title}`;
        $('role-badge').textContent = 'Rol · ' + (s.role || chapterOf(state.index).role);
        $('address-text').textContent = 'demo.local' + (s.route || '/');
        $('prev-btn').disabled = state.index === 0;
        $('next-label').textContent = state.index === SCENES.length - 1 ? 'Finalizar' : 'Siguiente';
        setPlayIcon(false);
        $('completion').classList.remove('show');
        stage.classList.remove('focused');
        // El modo se reaplica aquí: si no, «Probar yo» se queda sin recuadro tras el primer paso.
        stage.classList.toggle('practice', state.mode === 'practice');
        hotspot.classList.remove('visible');
        if (state.mode === 'practice' && s.rect) hotspot.classList.add('visible');
        cursor.style.opacity = '0';
        callout.classList.remove('visible');
        $('typing-chip').classList.remove('visible');
        world.style.transform = 'translate(0,0) scale(1)';
        renderOverlays(s);
        if (s.rect) {
          place(hotspot, s.rect);
          hotspot.setAttribute('aria-label', s.hint);
        }
        refreshLists();
        updateProgress();
        fadeStepText();
        writeHash();
        saveResume();
      }

      function setPlayIcon(playing) {
        $('play-btn').innerHTML = playing ? ICON.pause : ICON.play;
        $('play-btn').setAttribute('aria-label', playing ? 'Pausar' : 'Reproducir');
      }

      // La cámara se calcula en píxeles del escenario: con porcentajes se descolocaba
      // al cambiar de tamaño (modo cine, ventana redimensionada).
      function focusCamera(s) {
        if (!s.rect || reduced) return;
        const w = stage.clientWidth || VW;
        const h = stage.clientHeight || VH;
        const scale = 1.13;
        const cx = s.rect.x + s.rect.w / 2;
        const cy = s.rect.y + s.rect.h / 2;
        const tx = (VW / 2 - cx) * (w / VW) * scale;
        const ty = (VH / 2 - cy) * (h / VH) * scale;
        world.style.transform = `translate(${tx}px, ${ty}px) scale(${scale})`;
      }

      let resizeTimer;
      function relayout() {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          if (stage.classList.contains('focused')) focusCamera(scene());
          else world.style.transform = 'translate(0,0) scale(1)';
        }, 120);
      }
      window.addEventListener('resize', relayout);

      async function moveCursor(rect, token) {
        if (!rect) return;
        const x = rect.x + rect.w / 2;
        const y = rect.y + rect.h / 2;
        cursor.style.left = x / VW * 100 + '%';
        cursor.style.top = y / VH * 100 + '%';
        cursor.style.opacity = '1';
        cursor.style.transition = reduced ? 'none' : `left ${0.85 / state.speed}s var(--ease), top ${0.85 / state.speed}s var(--ease)`;
        await sleep(900);
        if (token !== state.token) throw new Error('cancelado');
      }

      async function typeValue(s, token) {
        if (!s.typing) return;
        const el = overlays.children[s.typing.index];
        if (!el) return;
        // La captura ya trae el valor escrito: al terminar se quita el recuadro para no duplicarlo.
        if (reduced) {
          el.remove();
          return;
        }
        const valueEl = el.querySelector('.field-value');
        $('typing-chip').classList.add('visible');
        if (s.rect) {
          $('typing-chip').style.left = pct(s.rect, 'left') + '%';
          $('typing-chip').style.top = `calc(${pct(s.rect, 'top')}% - 26px)`;
        }
        for (const char of s.typing.value) {
          if (token !== state.token) throw new Error('cancelado');
          valueEl.textContent += s.typing.password ? '•' : char;
          await sleep(70);
        }
        el.classList.remove('editing');
        el.querySelector('.caret')?.remove();
        await sleep(450);
        $('typing-chip').classList.remove('visible');
        el.remove();
      }

      function showCallout(s) {
        if (!s.rect || reduced || window.innerWidth < 760) return;
        const left = Math.min(78, Math.max(2, (s.rect.x + s.rect.w) / VW * 100 + 2));
        const top = Math.min(70, Math.max(4, s.rect.y / VH * 100 - 2));
        callout.style.left = left + '%';
        callout.style.top = top + '%';
        callout.querySelector('strong').textContent = s.title;
        callout.querySelector('span').textContent = s.expected;
        callout.classList.add('visible');
      }

      async function animateScene() {
        const token = ++state.token;
        const s = scene();
        if (s.action === 'goto' || s.action === 'done') {
          cursor.style.opacity = '0';
          await sleep(s.duration * 0.55);
          if (token !== state.token) return;
          finishStep();
          if (state.mode === 'demo') nextScene();
          return;
        }
        if (!s.rect) return;
        stage.classList.add('focused');
        focusCamera(s);
        hotspot.classList.add('visible');
        await moveCursor(s.rect, token);
        hotspot.classList.add('visible');
        showCallout(s);
        if (s.action === 'type') await typeValue(s, token);
        if (s.action === 'click') {
          cursor.classList.remove('clicking');
          void cursor.offsetWidth;
          cursor.classList.add('clicking');
          await sleep(650);
        } else {
          await sleep(900);
        }
        if (token !== state.token) return;
        await sleep(Math.max(500, s.duration * 0.18));
        if (token !== state.token) return;
        finishStep();
        if (state.mode === 'demo') nextScene();
        else {
          state.playing = false;
          setPlayIcon(false);
        }
      }

      function goTo(index) {
        state.index = Math.max(0, Math.min(SCENES.length - 1, index));
        renderScene();
        if (state.mode !== 'practice') animateScene();
      }

      function nextScene() {
        if (state.index >= SCENES.length - 1) {
          finishStep();
          state.playing = false;
          $('completion-text').textContent = `Repasaste ${DATA.chapters.length} capítulos y ${SCENES.length} pasos de la demo. Puedes repetir el recorrido o probar tú mismo.`;
          $('completion').classList.add('show');
          toast('Tutorial completado', 'success');
          return;
        }
        state.index += 1;
        renderScene();
        // En «Probar yo» el paso no se ejecuta solo: espera el clic del usuario.
        if (state.mode !== 'practice') animateScene();
        else if (!scene().rect) toast('Pulsa sobre la captura para continuar.');
      }

      function prevScene() {
        if (state.index > 0) goTo(state.index - 1);
      }

      function setMode(mode) {
        state.mode = mode;
        document.querySelectorAll('.mode-tab').forEach((btn) => {
          const active = btn.dataset.mode === mode;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', String(active));
        });
        stage.classList.toggle('practice', mode === 'practice');
        $('completion').classList.remove('show');
        if (mode === 'practice') {
          state.playing = false;
          hotspot.classList.toggle('visible', Boolean(scene().rect));
          cursor.style.opacity = '0';
          toast('Pulsa la zona indicada para completar el paso.');
        } else if (mode === 'demo') {
          animateScene();
        } else {
          state.playing = false;
          setPlayIcon(false);
          toast('Usa Siguiente para avanzar.');
        }
      }

      function togglePlay() {
        if (state.playing) {
          state.playing = false;
          state.token += 1;
          clearTimers();
          setPlayIcon(false);
          return;
        }
        if (state.index === SCENES.length - 1 && state.completed.has(state.index)) {
          reset();
        }
        state.playing = true;
        if (state.mode === 'practice') setMode('demo');
        setPlayIcon(true);
        animateScene();
      }

      function reset() {
        state.index = 0;
        state.completed.clear();
        state.playing = false;
        state.token += 1;
        renderScene();
        if (state.mode === 'demo') animateScene();
        toast('Tutorial reiniciado.');
      }

      function practiceClick(event) {
        event.stopPropagation();
        if (state.mode !== 'practice') {
          if (state.hotspots) toast(scene().hint);
          return;
        }
        finishStep();
        state.wrongClicks = 0;
        cursor.classList.remove('clicking');
        void cursor.offsetWidth;
        cursor.classList.add('clicking');
        toast('¡Correcto!', 'success');
        setTimeout(() => nextScene(), 650);
      }

      /* ---------- ampliación de la captura ---------- */
      const zoom = { scale: 1, x: 0, y: 0, drag: null };

      function applyZoom() {
        $('zoom-image').style.transform = `translate(${zoom.x}px, ${zoom.y}px) scale(${zoom.scale})`;
        $('zoom-body').style.cursor = zoom.scale > 1 ? 'grab' : 'zoom-in';
      }

      function openZoom() {
        const s = scene();
        const img = $('zoom-image');
        if (img.getAttribute('src') !== s.image) img.src = s.image;
        img.alt = `Captura ampliada de ${s.title}`;
        $('zoom-title').textContent = s.title;
        zoom.scale = 1; zoom.x = 0; zoom.y = 0;
        applyZoom();
        $('zoom-dialog').showModal();
      }

      $('zoom-btn').addEventListener('click', openZoom);
      $('zoom-close').addEventListener('click', () => $('zoom-dialog').close());
      $('zoom-reset').addEventListener('click', () => { zoom.scale = 1; zoom.x = 0; zoom.y = 0; applyZoom(); });
      $('zoom-body').addEventListener('wheel', (event) => {
        event.preventDefault();
        zoom.scale = Math.min(4, Math.max(1, zoom.scale * (event.deltaY < 0 ? 1.2 : 1 / 1.2)));
        if (zoom.scale === 1) { zoom.x = 0; zoom.y = 0; }
        applyZoom();
      }, { passive: false });
      $('zoom-image').addEventListener('pointerdown', (event) => {
        if (zoom.scale <= 1) return;
        zoom.drag = { x: event.clientX - zoom.x, y: event.clientY - zoom.y };
        $('zoom-body').style.cursor = 'grabbing';
        event.currentTarget.setPointerCapture?.(event.pointerId);
      });
      $('zoom-image').addEventListener('pointermove', (event) => {
        if (!zoom.drag) return;
        zoom.x = event.clientX - zoom.drag.x;
        zoom.y = event.clientY - zoom.drag.y;
        applyZoom();
      });
      $('zoom-image').addEventListener('pointerup', () => {
        zoom.drag = null;
        $('zoom-body').style.cursor = 'grab';
      });

      /* ---------- modo cine ---------- */
      function setCine(on) {
        document.body.classList.toggle('cine', on);
        $('cine-btn').setAttribute('aria-pressed', String(on));
        $('cine-exit').hidden = !on;
        if (on) document.documentElement.requestFullscreen?.().catch(() => {});
        else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
        relayout();
      }
      $('cine-btn').addEventListener('click', () => setCine(!document.body.classList.contains('cine')));
      $('cine-exit').addEventListener('click', () => setCine(false));
      document.addEventListener('fullscreenchange', () => {
        if (!document.fullscreenElement && document.body.classList.contains('cine')) setCine(false);
      });

      /* ---------- guía imprimible ---------- */
      $('print-btn').addEventListener('click', () => {
        const cont = $('print-guide');
        if (cont.dataset.built !== '1') {
          cont.innerHTML = DATA.chapters.map((c) => {
            const pasos = SCENES.filter((s) => s.chapter === c.title && s.action !== 'done');
            const filas = pasos.map((s, i) => `<article class="print-step"><img src="${s.image}" alt=""><div><h3>${i + 1}. ${esc(s.title)}</h3><p>${esc(s.text)}</p><p class="print-expected"><strong>Resultado esperado:</strong> ${esc(s.expected)}</p></div></article>`).join('');
            return `<section class="print-chapter"><header><h2>${esc(c.title)}</h2><p>${esc(c.goal)} · ${esc(c.role)}</p></header>${filas}</section>`;
          }).join('');
          cont.dataset.built = '1';
        }
        const listas = [...cont.querySelectorAll('img')].map((img) => img.decode?.().catch(() => {}));
        Promise.all(listas).then(() => window.print());
      });

      document.querySelectorAll('.mode-tab').forEach((btn) => btn.addEventListener('click', () => setMode(btn.dataset.mode)));
      document.querySelectorAll('[data-speed]').forEach((btn) => btn.addEventListener('click', () => {
        state.speed = Number(btn.dataset.speed);
        document.querySelectorAll('[data-speed]').forEach((b) => b.classList.toggle('active', b === btn));
        toast('Velocidad: ' + state.speed + '×');
      }));

      $('search-input').addEventListener('input', (event) => {
        state.query = event.target.value;
        refreshLists();
      });
      $('role-filter').addEventListener('change', (event) => {
        state.role = event.target.value;
        refreshLists();
      });

      $('next-btn').addEventListener('click', () => {
        if (state.mode === 'practice') {
          toast('En Probar yo, pulsa la zona destacada.');
          return;
        }
        nextScene();
      });
      $('prev-btn').addEventListener('click', prevScene);
      $('play-btn').addEventListener('click', togglePlay);
      $('reset-btn').addEventListener('click', reset);
      $('restart-completion').addEventListener('click', reset);
      $('practice-completion').addEventListener('click', () => { $('completion').classList.remove('show'); state.index = 0; state.completed.clear(); renderScene(); setMode('practice'); });
      hotspot.addEventListener('click', practiceClick);
      stage.addEventListener('click', (event) => {
        if (state.mode !== 'practice' || event.target === hotspot || hotspot.contains(event.target)) return;
        if (!scene().rect) { practiceClick(event); return; }
        state.wrongClicks += 1;
        toast(state.wrongClicks > 1 ? 'Busca el recuadro dorado.' : 'Casi. Pulsa la zona indicada.', 'error');
      });

      $('explore-btn').addEventListener('click', () => {
        state.hotspots = !state.hotspots;
        hotspot.classList.toggle('visible', state.hotspots && Boolean(scene().rect));
        $('explore-btn').textContent = state.hotspots ? 'Ocultar hotspots' : 'Explorar hotspots';
        toast(state.hotspots ? 'Hotspots visibles.' : 'Hotspots ocultos.');
      });
      $('help-btn').addEventListener('click', () => $('help-dialog').showModal());
      $('close-help').addEventListener('click', () => $('help-dialog').close());
      $('help-dialog').addEventListener('click', (e) => { if (e.target === $('help-dialog')) $('help-dialog').close(); });

      document.addEventListener('keydown', (event) => {
        if (document.querySelector('dialog[open]') || /INPUT|TEXTAREA|SELECT/.test(event.target.tagName)) return;
        if (event.code === 'Space') { event.preventDefault(); togglePlay(); }
        if (event.key === 'ArrowRight') { event.preventDefault(); nextScene(); }
        if (event.key === 'ArrowLeft') { event.preventDefault(); prevScene(); }
        if (event.key === '/') { event.preventDefault(); $('search-input').focus(); }
        if (event.key.toLowerCase() === 'z') openZoom();
        if (event.key.toLowerCase() === 'f') setCine(!document.body.classList.contains('cine'));
        if (event.key === 'Escape' && document.body.classList.contains('cine')) setCine(false);
        if (event.key.toLowerCase() === 'r') reset();
      });

      window.addEventListener('hashchange', () => {
        if (hashLock) return;
        const index = readHash();
        if (index !== null && index !== state.index) goTo(index);
      });

      $('page-title').textContent = DATA.subtitle || ('Tutorial interactivo · ' + DATA.project);
      document.title = DATA.subtitle || ('Tutorial interactivo · ' + DATA.project);
      $('page-subtitle').textContent = `${DATA.chapters.length} capítulos · ${SCENES.length} pasos · Aprendizaje guiado`;
      $('role-filter').insertAdjacentHTML('beforeend', [...new Set(DATA.chapters.map((c) => c.role))].map((r) => `<option value="${esc(r)}">${esc(r)}</option>`).join(''));

      const desdeHash = readHash();
      let desdeMemoria = 0;
      try { desdeMemoria = Number(localStorage.getItem(STORE) || 0); } catch { /* sin almacenamiento */ }
      const inicio = desdeHash !== null ? desdeHash : (Number.isFinite(desdeMemoria) ? desdeMemoria : 0);
      renderScene();
      if (inicio > 0 && inicio < SCENES.length) {
        goTo(inicio);
        toast(`Retomas el tutorial en el paso ${inicio + 1}. Pulsa R para empezar de cero.`);
      } else {
        setTimeout(() => { if (state.mode === 'demo') animateScene(); }, 500);
      }
    })();
