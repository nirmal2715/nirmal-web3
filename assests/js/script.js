(() => {
  'use strict';

  const root = document.documentElement;
  root.classList.remove('no-js');
  root.classList.add('js');

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia('(pointer: fine)').matches;
  const header = document.querySelector('[data-header]');
  const menuToggle = document.querySelector('[data-menu-toggle]');
  const menu = document.querySelector('[data-menu]');
  const loader = document.querySelector('.page-loader');
  const cvDialog = document.querySelector('#cv-dialog');
  let lenis = null;
  let updateLenis = null;
  let cursorTicker = null;
  let rainbowScroll = null;
  let lastDialogTrigger = null;
  let loadTimeline = null;
  let motionMedia = null;
  let proofRelay = null;
  let refreshFrame = null;
  let progressObserver = null;
  let pointerMotionCleanup = null;
  let playSfx = () => {};
  let loadSequenceStarted = false;
  let heroRevealStarted = false;
  let pageInitialized = false;

  const heroRevealSelector = '.hero-topbar, .hero-wordmark, .hero-coil, .hero-cutout, .hero-eyebrow, .hero-nav-group, .hero-headline, .hero-card, .hero-corner';

  const scheduleRefresh = () => {
    if (refreshFrame || !window.ScrollTrigger) return;
    refreshFrame = window.requestAnimationFrame(() => {
      refreshFrame = null;
      window.ScrollTrigger?.refresh();
    });
  };

  const forceHeroFinal = () => {
    loadTimeline?.kill();
    loadTimeline = null;
    root.classList.add('hero-revealed');
    if (window.gsap) gsap.set(heroRevealSelector, { clearProps: 'opacity,transform,filter,visibility,willChange' });
    else {
      document.querySelectorAll(heroRevealSelector).forEach((element) => {
        ['opacity', 'transform', 'filter', 'visibility', 'will-change'].forEach((property) => element.style.removeProperty(property));
      });
    }
    document.querySelector('.page-loader')?.remove();
    window.PortfolioBootstrap?.cancelFallback?.();
  };

  document.addEventListener('portfolio:fallback-reveal', forceHeroFinal);

  if (window.gsap) {
    const plugins = [
      window.ScrollTrigger,
      window.Flip,
      window.SplitText,
      window.ScrollToPlugin,
      window.ScrollSmoother,
      window.MotionPathPlugin,
      window.DrawSVGPlugin
    ].filter(Boolean);
    if (plugins.length) gsap.registerPlugin(...plugins);
  }

  const track = (eventName, label = '') => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: eventName, interaction_label: label });
    document.dispatchEvent(new CustomEvent('portfolio:analytics', { detail: { event: eventName, label } }));
  };

  const closeMenu = () => {
    if (!menuToggle || !menu) return;
    menuToggle.setAttribute('aria-expanded', 'false');
    menu.classList.remove('is-open');
    document.body.classList.remove('menu-open');
  };

  if (menuToggle && menu) {
    menuToggle.addEventListener('click', () => {
      const willOpen = menuToggle.getAttribute('aria-expanded') !== 'true';
      menuToggle.setAttribute('aria-expanded', String(willOpen));
      menu.classList.toggle('is-open', willOpen);
      document.body.classList.toggle('menu-open', willOpen);
      if (willOpen) menu.querySelector('a')?.focus();
    });
    menu.addEventListener('click', (event) => {
      if (event.target.closest('a')) closeMenu();
    });
    document.addEventListener('keydown', (event) => {
      if (event.key === 'Escape') {
        closeMenu();
        if (cvDialog?.open) cvDialog.close();
      }
    });
  }

  const updateHeader = () => {
    header?.classList.toggle('is-scrolled', window.scrollY > 16);
  };
  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });

  const initScrollProgress = () => {
    const fill = document.querySelector('[data-scroll-progress]');
    if (!fill) return;
    let frame = null;
    let maxScroll = 1;

    const measure = () => {
      maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    };
    const render = () => {
      frame = null;
      fill.style.transform = `scaleX(${Math.min(1, Math.max(0, window.scrollY / maxScroll))})`;
    };
    const requestRender = () => {
      if (frame) return;
      frame = window.requestAnimationFrame(render);
    };
    const refresh = () => {
      measure();
      requestRender();
    };

    measure();
    render();
    window.addEventListener('scroll', requestRender, { passive: true });
    window.addEventListener('resize', refresh, { passive: true });
    if ('ResizeObserver' in window) {
      progressObserver = new ResizeObserver(refresh);
      progressObserver.observe(document.documentElement);
    }
    document.fonts?.ready.then(refresh);
  };

  if (!prefersReducedMotion && window.Lenis && window.gsap && window.ScrollTrigger) {
    lenis = new Lenis({ lerp: 0.14, smoothWheel: true, syncTouch: false });
    lenis.on('scroll', ScrollTrigger.update);
    updateLenis = (time) => lenis.raf(time * 1000);
    gsap.ticker.add(updateLenis);
    gsap.ticker.lagSmoothing(0);
  }

  document.querySelectorAll('a[href^="#"]').forEach((link) => {
    link.addEventListener('click', (event) => {
      const selector = link.getAttribute('href');
      if (!selector || selector === '#') return;
      const target = document.querySelector(selector);
      if (!target) return;
      event.preventDefault();
      closeMenu();
      track('cta_click', selector.slice(1));
      if (lenis) lenis.scrollTo(target, { offset: -72, duration: 1.25 });
      else target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth' });
    });
  });

  const initActiveNavigation = () => {
    const navLinks = [...document.querySelectorAll('.site-nav a[href^="#"]')];
    const sections = navLinks.map((link) => document.querySelector(link.getAttribute('href'))).filter(Boolean);
    if (!sections.length || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      const visible = entries.filter((entry) => entry.isIntersecting).sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
      if (!visible) return;
      navLinks.forEach((link) => {
        const active = link.getAttribute('href') === `#${visible.target.id}`;
        link.classList.toggle('is-active', active);
        if (active) link.setAttribute('aria-current', 'page');
        else link.removeAttribute('aria-current');
      });
    }, { rootMargin: '-25% 0px -55% 0px', threshold: [0, .1, .3] });
    sections.forEach((section) => observer.observe(section));
  };

  const initSound = () => {
    const toggle = document.querySelector('[data-sound-toggle]');
    const label = toggle?.querySelector('[data-sound-label]');
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!toggle || !AudioContextClass) {
      toggle?.setAttribute('hidden', '');
      return;
    }

    const storageKey = 'nirmal-portfolio:sfx-enabled';
    const interactiveSelector = 'a, button, summary, .partner-card, .case-card, .outcome-card, .process-step, .journey-item, .tool-card, .company-card';
    let enabled = false;
    let context = null;
    let master = null;
    let activated = false;
    let lastHoverAt = 0;

    try { enabled = window.localStorage.getItem(storageKey) === 'true'; } catch (error) { enabled = false; }

    const syncToggle = () => {
      toggle.classList.toggle('is-enabled', enabled);
      toggle.setAttribute('aria-pressed', String(enabled));
      toggle.setAttribute('aria-label', enabled ? 'Mute interaction sounds' : 'Enable interaction sounds');
      if (label) label.textContent = enabled ? 'Sound on' : 'Sound muted';
    };

    const getContext = () => {
      if (!context) {
        context = new AudioContextClass();
        master = context.createGain();
        master.gain.value = .16;
        master.connect(context.destination);
      }
      return context;
    };

    const activateAudio = () => {
      activated = true;
      if (!enabled) return Promise.resolve();
      const audio = getContext();
      return audio.state === 'suspended' ? audio.resume().catch(() => undefined) : Promise.resolve();
    };

    const tone = (kind = 'click') => {
      if (!enabled || !activated || document.hidden) return;
      const audio = getContext();
      if (audio.state !== 'running') {
        audio.resume().then(() => tone(kind)).catch(() => undefined);
        return;
      }

      const now = audio.currentTime;
      const oscillator = audio.createOscillator();
      const voice = audio.createGain();
      const settings = {
        hover: { from: 690, to: 880, duration: .045, volume: .055, type: 'sine' },
        open: { from: 280, to: 460, duration: .085, volume: .085, type: 'triangle' },
        close: { from: 410, to: 230, duration: .075, volume: .075, type: 'triangle' },
        click: { from: 235, to: 175, duration: .07, volume: .08, type: 'triangle' }
      }[kind] || { from: 235, to: 175, duration: .07, volume: .08, type: 'triangle' };

      oscillator.type = settings.type;
      oscillator.frequency.setValueAtTime(settings.from, now);
      oscillator.frequency.exponentialRampToValueAtTime(settings.to, now + settings.duration);
      voice.gain.setValueAtTime(.0001, now);
      voice.gain.exponentialRampToValueAtTime(settings.volume, now + .008);
      voice.gain.exponentialRampToValueAtTime(.0001, now + settings.duration);
      oscillator.connect(voice);
      voice.connect(master);
      oscillator.start(now);
      oscillator.stop(now + settings.duration + .012);
    };

    playSfx = tone;
    syncToggle();

    document.addEventListener('pointerdown', activateAudio, { capture: true, once: true });
    toggle.addEventListener('click', () => {
      enabled = !enabled;
      try { window.localStorage.setItem(storageKey, String(enabled)); } catch (error) { /* Persistence is optional. */ }
      syncToggle();
      activated = true;
      if (enabled) activateAudio().then(() => tone('open'));
      else context?.suspend().catch(() => undefined);
    });

    document.addEventListener('pointerover', (event) => {
      if (event.pointerType && event.pointerType !== 'mouse') return;
      const target = event.target.closest?.(interactiveSelector);
      if (!target || target === toggle || target.contains(event.relatedTarget)) return;
      const now = performance.now();
      if (now - lastHoverAt < 110) return;
      lastHoverAt = now;
      tone('hover');
    }, { passive: true });

    document.addEventListener('click', (event) => {
      const target = event.target.closest?.(interactiveSelector);
      if (!target || target === toggle || target.matches('.faq-stage-close') || target.closest('summary')) return;
      activated = true;
      tone('click');
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden) context?.suspend().catch(() => undefined);
    });
  };

  const initAttentionTitle = () => {
    const originalTitle = document.title;
    const favicon = document.querySelector('link[rel="icon"]');
    const originalIcon = favicon?.getAttribute('href') || '';
    const attentionIcon = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="16" fill="#852c02"/><path d="M18 33h23m-9-10 10 10-10 10" fill="none" stroke="#f7f1e6" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>')}`;
    const restore = () => {
      document.title = originalTitle;
      if (favicon && originalIcon) favicon.setAttribute('href', originalIcon);
    };
    const update = () => {
      if (document.hidden) {
        document.title = 'Come back! 👋';
        favicon?.setAttribute('href', attentionIcon);
      } else restore();
    };
    document.addEventListener('visibilitychange', update);
    window.addEventListener('pageshow', restore);
    window.addEventListener('pagehide', restore);
  };

  const initDisclosureGroups = () => {
    [document.querySelector('.capability-grid'), document.querySelector('.faq-list')].forEach((group) => {
      if (!group) return;
      const disclosures = [...group.querySelectorAll('details')];
      const panelMap = new Map(disclosures.map((details) => {
        const summary = details.querySelector(':scope > summary');
        const panel = summary ? document.getElementById(summary.getAttribute('aria-controls')) : null;
        return [details, panel];
      }));
      let answerStage = null;
      let answerViewport = null;
      let stageSwitchTimer = null;
      let updateFaqStage = null;

      if (group.classList.contains('faq-list')) {
        answerStage = document.createElement('div');
        answerStage.className = 'faq-answer-stage';
        answerStage.setAttribute('aria-label', 'Selected FAQ answer');
        answerStage.innerHTML = `
          <div class="faq-stage-header" aria-hidden="true">
            <span><i></i>Straight answers</span>
            <strong data-faq-position>01 / 09</strong>
          </div>
          <div class="faq-stage-question" aria-hidden="true">
            <strong class="faq-stage-number" data-faq-number>01</strong>
            <div class="faq-stage-question-copy">
              <span data-faq-stage-category>Scope / Positioning</span>
              <h3 data-faq-question>Are you mainly a listing manager?</h3>
            </div>
            <i class="faq-stage-accent"></i>
          </div>
          <div class="faq-stage-answer"></div>
          <div class="faq-stage-footer" aria-hidden="true">
            <span class="faq-stage-keywords" data-faq-stage-keywords>BD Strategy • Partnerships • Market Execution</span>
            <span class="faq-stage-progress" data-faq-progress></span>
          </div>
          <span class="faq-stage-art" aria-hidden="true"></span>
          <p class="sr-only" role="status" aria-live="polite" data-faq-announcer></p>
          <button class="faq-stage-close" type="button" aria-label="Close FAQ answer">×</button>`;
        answerViewport = answerStage.querySelector('.faq-stage-answer');
        panelMap.forEach((panel) => { if (panel) answerViewport?.append(panel); });
        const progress = answerStage.querySelector('[data-faq-progress]');
        disclosures.forEach((_, index) => {
          const marker = document.createElement('i');
          marker.setAttribute('data-faq-marker', String(index));
          progress?.append(marker);
        });
        group.append(answerStage);
        group.classList.add('is-staged');
        if (window.matchMedia('(max-width: 640px)').matches) {
          disclosures.forEach((details) => { details.open = false; });
        }

        updateFaqStage = (details) => {
          const index = disclosures.indexOf(details);
          const summary = details.querySelector(':scope > summary');
          if (index < 0 || !summary || !answerStage) return;
          const questionClone = summary.cloneNode(true);
          questionClone.querySelectorAll('span, i').forEach((node) => node.remove());
          const number = String(index + 1).padStart(2, '0');
          const setText = (selector, value) => {
            const node = answerStage.querySelector(selector);
            if (node) node.textContent = value;
          };
          setText('[data-faq-position]', `${number} / ${String(disclosures.length).padStart(2, '0')}`);
          setText('[data-faq-number]', number);
          setText('[data-faq-stage-category]', details.dataset.faqCategory || 'Portfolio FAQ');
          setText('[data-faq-question]', questionClone.textContent.trim());
          setText('[data-faq-stage-keywords]', details.dataset.faqKeywords || 'Direct answer • Working context');
          setText('[data-faq-announcer]', `Question ${number} expanded`);
          answerStage.querySelectorAll('[data-faq-marker]').forEach((marker, markerIndex) => {
            marker.classList.toggle('is-current', markerIndex === index);
          });
          answerStage.classList.remove('is-switching', 'is-empty');
          void answerStage.offsetWidth;
          answerStage.classList.add('is-switching');
          if (stageSwitchTimer) window.clearTimeout(stageSwitchTimer);
          stageSwitchTimer = window.setTimeout(() => answerStage?.classList.remove('is-switching'), 460);
        };

        const closeAnswer = () => {
          const openDetails = disclosures.find((details) => details.open);
          if (!openDetails) return;
          const summary = openDetails.querySelector('summary');
          openDetails.open = false;
          summary?.focus();
        };
        answerStage.querySelector('.faq-stage-close')?.addEventListener('click', closeAnswer);
        document.addEventListener('keydown', (event) => {
          if (event.key === 'Escape' && disclosures.some((details) => details.open)) closeAnswer();
        });
      }

      const syncDisclosure = (details) => {
        const summary = details.querySelector(':scope > summary');
        const panel = panelMap.get(details);
        if (!summary || !panel) return;
        if (!summary.id) summary.id = `${panel.id}-trigger`;
        summary.setAttribute('aria-expanded', String(details.open));
        panel.setAttribute('role', 'region');
        panel.setAttribute('aria-labelledby', summary.id);
        panel.setAttribute('aria-hidden', String(!details.open));
        panel.classList.toggle('is-open', details.open);
        if (details.open) panel.removeAttribute('inert');
        else panel.setAttribute('inert', '');
        if (answerStage) {
          const hasOpenAnswer = disclosures.some((item) => item.open);
          group.classList.toggle('has-open', hasOpenAnswer);
          answerStage.classList.toggle('is-empty', !hasOpenAnswer);
          answerStage.setAttribute('aria-hidden', String(!hasOpenAnswer));
          if (hasOpenAnswer) answerStage.removeAttribute('inert');
          else answerStage.setAttribute('inert', '');
          if (details.open) updateFaqStage?.(details);
        }
      };

      disclosures.forEach((details) => {
        syncDisclosure(details);
        const summary = details.querySelector(':scope > summary');
        summary?.addEventListener('keydown', (event) => {
          if (!['Enter', ' ', 'Spacebar'].includes(event.key)) return;
          event.preventDefault();
          details.open = !details.open;
        });
        details.addEventListener('toggle', () => {
          if (details.open) {
            disclosures.forEach((other) => {
              if (other !== details && other.open) {
                other.dataset.silentToggle = 'true';
                other.open = false;
              }
            });
          }
          syncDisclosure(details);
          if (details.dataset.silentToggle === 'true') {
            delete details.dataset.silentToggle;
            return;
          }
          playSfx(details.open ? 'open' : 'close');
        });
      });
    });
  };

  const initScrollMotion = () => {
    const revealElements = [...document.querySelectorAll('.reveal-on-scroll:not([data-motion-managed])')];
    if (!window.gsap || !window.ScrollTrigger || prefersReducedMotion) {
      revealElements.forEach((element) => {
        element.style.opacity = '1';
        element.style.transform = 'none';
      });
      return;
    }

    ScrollTrigger.batch(revealElements, {
      start: 'top 89%',
      once: true,
      interval: .08,
      batchMax: 8,
      onEnter: (batch) => gsap.fromTo(batch,
        { opacity: 0, y: 32 },
        {
          opacity: 1,
          y: 0,
          duration: .82,
          stagger: .075,
          ease: 'power3.out',
          overwrite: 'auto'
        })
    });

    document.querySelectorAll('[data-theme="dark"]').forEach((section) => {
      ScrollTrigger.create({
        trigger: section,
        start: 'top 8%',
        end: 'bottom 8%',
        toggleClass: { targets: header, className: 'is-dark' }
      });
    });
  };

  const initSplitReveals = () => {
    if (!window.gsap || !window.ScrollTrigger || !window.SplitText || prefersReducedMotion) return;

    document.querySelectorAll('main h2, .footer-brand').forEach((heading) => {
      if (heading.dataset.splitReady === 'true') return;
      heading.dataset.splitReady = 'true';
      const split = new SplitText(heading, { type: 'words', wordsClass: 'split-word', aria: 'auto' });
      gsap.fromTo(split.words,
        { yPercent: 55, opacity: 0, filter: 'blur(5px)' },
        {
          yPercent: 0,
          opacity: 1,
          filter: 'blur(0px)',
          duration: .78,
          stagger: .035,
          ease: 'power3.out',
          clearProps: 'filter',
          scrollTrigger: { trigger: heading, start: 'top 88%', once: true }
        });
    });
  };

  const initProcessLifecycle = () => {
    const processList = document.querySelector('.process-list');
    const processSteps = [...document.querySelectorAll('[data-process-step]')];
    const current = document.querySelector('[data-process-current]');
    const currentLabel = document.querySelector('[data-process-current-label]');
    if (!processList || !processSteps.length) return;

    let activeIndex = -1;
    const setStage = (index, progress = null) => {
      const nextIndex = Math.max(0, Math.min(processSteps.length - 1, index));
      if (nextIndex !== activeIndex) {
        activeIndex = nextIndex;
        processSteps.forEach((step, stepIndex) => {
          const isActive = stepIndex === nextIndex;
          step.classList.toggle('is-active', isActive);
          step.classList.toggle('is-past', stepIndex < nextIndex);
          if (isActive) step.setAttribute('aria-current', 'step');
          else step.removeAttribute('aria-current');
        });
        if (current) current.textContent = `${String(nextIndex + 1).padStart(2, '0')} / ${String(processSteps.length).padStart(2, '0')}`;
        if (currentLabel) currentLabel.textContent = processSteps[nextIndex].querySelector('h3')?.textContent || '';
      }
      if (progress !== null) {
        const normalized = Math.max(0, Math.min(1, progress));
        processList.style.setProperty('--process-progress', normalized.toFixed(3));
        processList.classList.toggle('is-complete', normalized >= .94 && nextIndex === processSteps.length - 1);
      }
    };

    setStage(0, 0);
    let updateFrame = null;
    const updateFromScroll = () => {
      updateFrame = null;
      const rect = processList.getBoundingClientRect();
      const startLine = window.innerHeight * .64;
      const endLine = window.innerHeight * .46;
      const distance = Math.max(1, rect.height + startLine - endLine);
      const progress = Math.max(0, Math.min(1, (startLine - rect.top) / distance));
      const index = Math.min(processSteps.length - 1, Math.floor(progress * processSteps.length));
      setStage(index, progress);
    };
    const requestUpdate = () => {
      if (updateFrame) return;
      updateFrame = window.requestAnimationFrame(updateFromScroll);
    };
    window.addEventListener('scroll', requestUpdate, { passive: true });
    window.addEventListener('resize', requestUpdate, { passive: true });
    if ('ResizeObserver' in window) new ResizeObserver(requestUpdate).observe(processList);
    document.fonts?.ready.then(requestUpdate);
    requestUpdate();
  };

  const initEcosystemExperience = () => {
    const map = document.querySelector('[data-ecosystem-map]');
    const grid = document.querySelector('[data-ecosystem-cards]');
    const cards = [...document.querySelectorAll('[data-ecosystem-card]')];
    const nodes = [...document.querySelectorAll('[data-ecosystem-node]')];
    const edges = [...document.querySelectorAll('[data-ecosystem-edge]')];
    const peerEdges = [...document.querySelectorAll('.ecosystem-peer')];
    const status = document.querySelector('[data-ecosystem-status]');
    if (!map || !grid || !cards.length) return;

    let scrollIndex = 0;
    let userIndex = null;

    const labelFor = (index) => cards[index]?.querySelector('h3')?.textContent.trim() || 'Ecosystem';
    const updateStatus = (index) => {
      if (status) status.textContent = `Active: ${labelFor(index)}`;
    };
    const updateConnectionFocus = (index) => {
      edges.forEach((edge, edgeIndex) => edge.classList.toggle('is-focused', edgeIndex === index));
      peerEdges.forEach((edge) => edge.classList.toggle('is-focused', edge.classList.contains(`edge-0${index + 1}`)));
      nodes.forEach((node, nodeIndex) => node.classList.toggle('is-focused', nodeIndex === index));
    };
    const setScrollIndex = (index) => {
      scrollIndex = Math.max(0, Math.min(cards.length - 1, index));
      cards.forEach((card, cardIndex) => card.classList.toggle('is-current', cardIndex === scrollIndex));
      if (userIndex === null) {
        updateConnectionFocus(scrollIndex);
        updateStatus(scrollIndex);
      }
    };
    const setUserIndex = (index = null) => {
      userIndex = Number.isInteger(index) ? index : null;
      grid.classList.toggle('has-card-focus', userIndex !== null);
      cards.forEach((card, cardIndex) => card.classList.toggle('is-focused', cardIndex === userIndex));
      const effectiveIndex = userIndex ?? scrollIndex;
      updateConnectionFocus(effectiveIndex);
      updateStatus(effectiveIndex);
    };
    const setActivationIndex = (index) => {
      const nextIndex = Math.max(0, Math.min(cards.length - 1, index));
      cards.forEach((card, cardIndex) => card.classList.toggle('is-activated', cardIndex <= nextIndex));
      nodes.forEach((node, nodeIndex) => node.classList.toggle('is-activated', nodeIndex <= nextIndex));
      edges.forEach((edge, edgeIndex) => edge.classList.toggle('is-activated', edgeIndex <= nextIndex));
      setScrollIndex(nextIndex);
    };

    cards.forEach((card, index) => {
      card.addEventListener('pointerenter', () => setUserIndex(index));
      card.addEventListener('pointerleave', () => setUserIndex(null));
      card.addEventListener('focus', () => setUserIndex(index));
      card.addEventListener('blur', () => setUserIndex(null));
    });
    nodes.forEach((node, index) => {
      node.addEventListener('pointerenter', () => setUserIndex(index));
      node.addEventListener('pointerleave', () => setUserIndex(null));
      node.addEventListener('focus', () => setUserIndex(index));
      node.addEventListener('blur', () => setUserIndex(null));
      node.addEventListener('click', () => cards[index]?.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'center' }));
    });

    setScrollIndex(0);

    if (!window.gsap || !window.ScrollTrigger || prefersReducedMotion) {
      map.classList.add('is-network-visible');
      setActivationIndex(cards.length - 1);
      setScrollIndex(0);
      const observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) setScrollIndex(cards.indexOf(entry.target));
        });
      }, { rootMargin: '-35% 0px -35% 0px', threshold: .01 });
      cards.forEach((card) => observer.observe(card));
      return;
    }

    ScrollTrigger.create({
      trigger: map,
      start: 'top 78%',
      once: true,
      onEnter: () => map.classList.add('is-network-visible')
    });

    const ecosystemSection = document.querySelector('#ecosystem');
    let ecosystemFrame = null;
    const updateEcosystemFromScroll = () => {
      ecosystemFrame = null;
      const rect = ecosystemSection.getBoundingClientRect();
      const startLine = window.innerHeight * .65;
      const endLine = window.innerHeight * .4;
      const distance = Math.max(1, rect.height + startLine - endLine);
      const progress = Math.max(0, Math.min(1, (startLine - rect.top) / distance));
      const index = Math.min(cards.length - 1, Math.floor(progress * cards.length));
      setActivationIndex(index);
      if (rect.top < window.innerHeight * .78) map.classList.add('is-network-visible');
    };
    const requestEcosystemUpdate = () => {
      if (ecosystemFrame) return;
      ecosystemFrame = window.requestAnimationFrame(updateEcosystemFromScroll);
    };
    window.addEventListener('scroll', requestEcosystemUpdate, { passive: true });
    window.addEventListener('resize', requestEcosystemUpdate, { passive: true });
    requestEcosystemUpdate();

    cards.forEach((card) => {
      gsap.fromTo(card, { y: 38, opacity: 0 }, {
        y: 0,
        opacity: 1,
        duration: .75,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: card,
          start: 'top 87%',
          once: true
        }
      });
    });
  };

  const initSectionMotion = () => {
    const indices = [...document.querySelectorAll('.section-index')];
    const accents = [...document.querySelectorAll('main h2 em, .skills-title em')];
    const journey = document.querySelector('.journey');
    const journeyItems = [...document.querySelectorAll('.journey-item')];

    initProcessLifecycle();
    initEcosystemExperience();

    if (!window.gsap || !window.ScrollTrigger || prefersReducedMotion) {
      indices.forEach((index) => index.classList.add('is-index-visible'));
      accents.forEach((accent) => accent.classList.add('is-accent-active'));
      journey?.style.setProperty('--journey-progress', '1');
      journeyItems.forEach((item) => item.classList.add('is-reached'));
      return;
    }

    indices.forEach((index) => {
      ScrollTrigger.create({
        trigger: index,
        start: 'top 91%',
        once: true,
        onEnter: () => index.classList.add('is-index-visible')
      });
    });

    accents.forEach((accent) => {
      ScrollTrigger.create({
        trigger: accent,
        start: 'top 88%',
        end: 'bottom 12%',
        toggleClass: { targets: accent, className: 'is-accent-active' }
      });
    });

    if (journey) {
      ScrollTrigger.create({
        trigger: journey,
        start: 'top 76%',
        end: 'bottom 48%',
        scrub: .35,
        onUpdate: (self) => journey.style.setProperty('--journey-progress', self.progress.toFixed(3))
      });
      journeyItems.forEach((item) => {
        ScrollTrigger.create({
          trigger: item,
          start: 'top 77%',
          once: true,
          onEnter: () => item.classList.add('is-reached')
        });
      });
    }

    const caseDetails = [...document.querySelectorAll('.case-card > *')];
    if (caseDetails.length) {
      gsap.fromTo(caseDetails, { y: 18, opacity: 0 }, {
        y: 0,
        opacity: 1,
        duration: .62,
        stagger: .035,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.case-viewport', start: 'top 86%', once: true }
      });
    }

    const cardMarks = [...document.querySelectorAll('.partner-card > span, .outcome-card > span, .tool-card > span')];
    ScrollTrigger.batch(cardMarks, {
      start: 'top 88%',
      once: true,
      interval: .08,
      onEnter: (batch) => gsap.fromTo(batch, { scale: .72, opacity: 0, rotate: -5 }, {
        scale: 1,
        opacity: 1,
        rotate: 0,
        duration: .5,
        stagger: .06,
        ease: 'back.out(1.6)'
      })
    });

    const companyBadge = document.querySelector('.company-card strong');
    if (companyBadge) {
      gsap.fromTo(companyBadge, { opacity: 0, x: -18 }, {
        opacity: 1,
        x: 0,
        duration: .65,
        ease: 'power3.out',
        scrollTrigger: { trigger: '.company-card', start: 'top 84%', once: true }
      });
    }
  };

  let swiperPromise = null;
  const loadSwiper = () => {
    if (window.Swiper) return Promise.resolve(true);
    if (swiperPromise) return swiperPromise;
    swiperPromise = new Promise((resolve) => {
      const css = document.createElement('link');
      css.rel = 'stylesheet';
      css.href = './swiper@11/swiper-bundle.min.css';
      document.head.appendChild(css);
      const js = document.createElement('script');
      js.src = './swiper@11/swiper-bundle.min.js';
      js.onload = () => resolve(true);
      js.onerror = () => resolve(false);
      document.head.appendChild(js);
    });
    return swiperPromise;
  };

  const initCaseRail = () => {
    const section = document.querySelector('.case-section');
    const stage = document.querySelector('.case-stage');
    const viewport = document.querySelector('[data-case-viewport]');
    const rail = document.querySelector('[data-case-rail]');
    const progress = document.querySelector('[data-case-progress]');
    if (!section || !stage || !viewport || !rail) return;

    const useNativeRail = () => {
      viewport.classList.add('is-native-scroll');
      const updateMobileProgress = () => {
        if (!progress) return;
        const max = viewport.scrollWidth - viewport.clientWidth;
        const ratio = max > 0 ? viewport.scrollLeft / max : 1;
        progress.style.transform = `scaleX(${ratio})`;
      };
      viewport.addEventListener('scroll', updateMobileProgress, { passive: true });
      updateMobileProgress();
    };

    if (window.innerWidth <= 899) {
      if (prefersReducedMotion || window.innerWidth > 640) {
        useNativeRail();
        return;
      }
      const buildSwiperRail = () => {
        if (!window.Swiper) {
          useNativeRail();
          return;
        }
        const slides = [...rail.querySelectorAll('.case-card')];
        viewport.classList.add('swiper', 'is-swiper-ready');
        rail.classList.add('swiper-wrapper');
        slides.forEach((slide) => slide.classList.add('swiper-slide'));

        const updateSwiperProgress = (swiper) => {
          if (!progress) return;
          const visibleFloor = slides.length ? 100 / slides.length : 100;
          progress.style.transform = `scaleX(${Math.max(visibleFloor / 100, swiper.progress)})`;
        };
        const swiper = new Swiper(viewport, {
          slidesPerView: 'auto',
          spaceBetween: 16,
          speed: 650,
          grabCursor: true,
          watchOverflow: true,
          keyboard: { enabled: true, onlyInViewport: true },
          a11y: { enabled: true },
          on: {
            init: updateSwiperProgress,
            progress: updateSwiperProgress,
            slideChange: updateSwiperProgress
          }
        });
        viewport.caseSwiper = swiper;
      };
      loadSwiper().then(buildSwiperRail);
      return;
    }

    if (prefersReducedMotion || !window.gsap || !window.ScrollTrigger) {
      useNativeRail();
      return;
    }

    const distance = () => Math.max(0, rail.scrollWidth - window.innerWidth);
    gsap.to(rail, {
      x: () => -distance(),
      ease: 'none',
      scrollTrigger: {
        trigger: viewport,
        start: 'top 10%',
        end: () => `+=${distance() + window.innerHeight * .35}`,
        pin: viewport,
        scrub: .8,
        anticipatePin: 1,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          if (progress) progress.style.transform = `scaleX(${self.progress})`;
        }
      }
    });
  };

  /* Connected cross-section motion --------------------------------------- */
  const initProofRelay = () => {
    const main = document.querySelector('#main-content');
    const relayPairs = [
      ['[data-proof-source="listings"] strong', '[data-proof-target="listings"] > strong'],
      ['[data-proof-source="engagements"] > strong', '[data-proof-target="engagements"] > strong']
    ].map(([sourceSelector, targetSelector]) => ({
      source: document.querySelector(sourceSelector),
      target: document.querySelector(targetSelector)
    })).filter(({ source, target }) => source && target);

    if (!main || relayPairs.length !== 2) return null;

    relayPairs.forEach((pair) => {
      pair.ghost = pair.source.cloneNode(true);
      pair.ghost.className = 'proof-relay-ghost';
      pair.ghost.setAttribute('aria-hidden', 'true');
      main.appendChild(pair.ghost);
    });

    const measure = () => {
      const mainRect = main.getBoundingClientRect();
      relayPairs.forEach((pair) => {
        const textBounds = (element) => {
          const range = document.createRange();
          range.selectNodeContents(element);
          const rect = range.getBoundingClientRect();
          range.detach?.();
          return rect;
        };
        const sourceRect = textBounds(pair.source);
        const targetRect = textBounds(pair.target);
        const sourceStyle = window.getComputedStyle(pair.source);
        const targetStyle = window.getComputedStyle(pair.target);
        const sourceSize = Number.parseFloat(sourceStyle.fontSize) || 1;
        const targetSize = Number.parseFloat(targetStyle.fontSize) || sourceSize;

        pair.ghost.style.left = `${sourceRect.left - mainRect.left}px`;
        pair.ghost.style.top = `${sourceRect.top - mainRect.top}px`;
        pair.ghost.style.color = sourceStyle.color;
        pair.ghost.style.fontFamily = sourceStyle.fontFamily;
        pair.ghost.style.fontSize = sourceStyle.fontSize;
        pair.ghost.style.fontWeight = sourceStyle.fontWeight;
        pair.ghost.style.letterSpacing = sourceStyle.letterSpacing;
        pair.ghost.style.lineHeight = sourceStyle.lineHeight;
        pair.deltaX = targetRect.left - sourceRect.left;
        pair.deltaY = targetRect.top - sourceRect.top;
        pair.scale = targetSize / sourceSize;
      });
    };

    measure();
    window.ScrollTrigger.addEventListener('refreshInit', measure);

    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: '.proof-strip',
        start: 'top 96%',
        end: 'top 55%',
        scrub: .45,
        invalidateOnRefresh: true
      }
    });

    relayPairs.forEach((pair) => {
      timeline
        .fromTo(pair.source, { opacity: 1 }, { opacity: 0, duration: .34, ease: 'none' }, 0)
        .fromTo(pair.ghost, { x: 0, y: 0, scale: 1, opacity: 0 }, {
          x: () => pair.deltaX,
          y: () => pair.deltaY,
          scale: () => pair.scale,
          opacity: 1,
          duration: .82,
          ease: 'none'
        }, .04)
        .to(pair.ghost, { opacity: 0, duration: .14, ease: 'none' }, .84)
        .fromTo(pair.target, { opacity: 0 }, { opacity: 1, duration: .16, ease: 'none' }, .84);
    });

    return {
      measure,
      destroy() {
        window.ScrollTrigger.removeEventListener('refreshInit', measure);
        timeline.scrollTrigger?.kill();
        timeline.kill();
        gsap.set(relayPairs.flatMap(({ source, target }) => [source, target]), { clearProps: 'opacity' });
        relayPairs.forEach(({ ghost }) => ghost.remove());
      }
    };
  };

  const initConnectedMotion = () => {
    if (prefersReducedMotion || !window.gsap || !window.ScrollTrigger) return;

    motionMedia = gsap.matchMedia();
    motionMedia.add('(min-width: 900px)', () => {
      proofRelay = initProofRelay();

      const capabilitiesTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: '#track-record',
          start: 'top 94%',
          end: 'top 52%',
          scrub: .55,
          invalidateOnRefresh: true
        }
      });
      capabilitiesTimeline
        .to('.capability-grid', { xPercent: -4, y: -24, scale: .985, opacity: .18, ease: 'none' }, 0)
        .fromTo('.case-intro', { xPercent: 5, y: 28, opacity: .18 }, { xPercent: 0, y: 0, opacity: 1, ease: 'none' }, 0);

      const outcomesTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: '#outcomes',
          start: 'top 92%',
          end: 'top 48%',
          scrub: .55,
          invalidateOnRefresh: true
        }
      });
      outcomesTimeline
        .to('.process-step:nth-last-child(-n+2)', { x: -32, opacity: .18, stagger: .04, ease: 'none' }, 0)
        .fromTo('.outcome-grid', { x: 56, opacity: .2 }, { x: 0, opacity: 1, ease: 'none' }, 0);

      return () => {
        proofRelay?.destroy();
        proofRelay = null;
      };
    });

    motionMedia.add('(max-width: 899px)', () => {
      gsap.fromTo('.proof-item', { y: 18, opacity: 0 }, {
        y: 0,
        opacity: 1,
        duration: .45,
        stagger: .05,
        ease: 'power2.out',
        scrollTrigger: { trigger: '.proof-strip', start: 'top 88%', once: true }
      });

      const capabilitiesTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: '#track-record',
          start: 'top 96%',
          end: 'top 72%',
          scrub: .3,
          invalidateOnRefresh: true
        }
      });
      capabilitiesTimeline
        .to('.capability-grid', { x: -16, y: -10, opacity: .38, ease: 'none' }, 0)
        .fromTo('.case-intro', { x: 16, y: 12, opacity: .35 }, { x: 0, y: 0, opacity: 1, ease: 'none' }, 0);

      const outcomesTimeline = gsap.timeline({
        scrollTrigger: {
          trigger: '#outcomes',
          start: 'top 94%',
          end: 'top 70%',
          scrub: .3,
          invalidateOnRefresh: true
        }
      });
      outcomesTimeline
        .to('.process-step:nth-last-child(-n+2)', { x: -14, opacity: .45, ease: 'none' }, 0)
        .fromTo('.outcome-grid', { x: 18, opacity: .35 }, { x: 0, opacity: 1, ease: 'none' }, 0);
    });
  };

  const initRainbowScroll = () => {
    rainbowScroll?.destroy();
    rainbowScroll = null;
    if (prefersReducedMotion || !window.SimplexNoise || !window.gsap || !window.ScrollTrigger) return;

    const main = document.querySelector('#main-content');
    if (!main) return;

    const pageHeight = Math.max(main.scrollHeight, main.offsetHeight);
    const cap = window.innerWidth < 640 ? 90 : window.innerWidth < 992 ? 160 : 420;
    const count = Math.min(Math.max(Math.floor(pageHeight / 40), 90), cap);
    const noise = new SimplexNoise('nirmal-portfolio');
    const wrapper = document.createElement('div');
    const fragment = document.createDocumentFragment();
    const circles = [];

    wrapper.id = 'rainbow-wrapper';
    wrapper.setAttribute('aria-hidden', 'true');

    for (let index = 0; index < count; index += 1) {
      const progress = count > 1 ? index / (count - 1) : 0;
      const pageY = progress * pageHeight;
      const broadWave = noise.noise2D(pageY * .0014, .35);
      const fineWave = noise.noise2D(pageY * .0042, 4.1);
      const x = (broadWave * 165) + (fineWave * 34);
      const rotation = noise.noise2D(pageY * .0027, 8.3) * 245;
      const scaleX = 1.2 + Math.abs(noise.noise2D(pageY * .0031, 12.8)) * 2.5;
      const scaleY = 1.1 + Math.abs(noise.noise2D(pageY * .0037, 18.6)) * 2.9;
      const circle = document.createElement('span');

      circle.className = 'rainbow-circle';
      circle.style.top = `${progress * 100}%`;
      circle.style.left = `calc(50% + ${x.toFixed(2)}px)`;
      circle.style.transform = `translateX(-50%) rotate(${rotation.toFixed(2)}deg) scale(${scaleX.toFixed(2)}, ${scaleY.toFixed(2)})`;
      circle.style.borderColor = Math.floor(pageY / 520) % 2
        ? 'rgba(173, 75, 29, .72)'
        : 'rgba(224, 160, 79, .78)';
      circles.push(circle);
      fragment.append(circle);
    }

    wrapper.append(fragment);
    main.prepend(wrapper);

    const timeline = gsap.timeline({
      scrollTrigger: {
        trigger: main,
        start: 'top 25%',
        end: 'bottom bottom',
        scrub: .7,
        invalidateOnRefresh: true
      }
    });
    timeline.to(circles, {
      opacity: (index) => index % 2 ? .5 : .58,
      duration: .08,
      stagger: { each: .009, from: 'start' },
      ease: 'none'
    });

    rainbowScroll = {
      destroy() {
        timeline.scrollTrigger?.kill();
        timeline.kill();
        wrapper.remove();
      }
    };
  };

  const buildMailto = (kind, values) => {
    const isCV = kind === 'cv_request';
    const subject = isCV
      ? `CV request — ${values.name || 'Professional opportunity'}`
      : `Portfolio opportunity — ${values.opportunityType || 'Web3 conversation'}`;
    const orderedLabels = isCV
      ? [['Name', 'name'], ['Company / organization', 'company'], ['Work email', 'email'], ['Role / relationship', 'role'], ['LinkedIn', 'linkedin'], ['Reason', 'reason']]
      : [['Name', 'name'], ['Work email', 'email'], ['Company / project', 'company'], ['Role', 'role'], ['Telegram / LinkedIn', 'contact'], ['Opportunity type', 'opportunityType'], ['Website', 'website'], ['Goal', 'message']];
    const body = orderedLabels.map(([label, key]) => `${label}: ${values[key] || '—'}`).join('\n\n');
    return `mailto:nirmalqayyumbaig@gmail.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  };

  const setFormState = (form, state, message) => {
    const button = form.querySelector('button[type="submit"]');
    const status = form.querySelector('.form-status');
    if (button) {
      button.disabled = state === 'loading';
      const label = button.querySelector('span');
      if (label) {
        if (!label.dataset.defaultLabel) label.dataset.defaultLabel = label.textContent;
        label.textContent = state === 'loading' ? 'Sending…' : label.dataset.defaultLabel;
      }
    }
    if (status) {
      status.textContent = message || '';
      status.classList.toggle('is-error', state === 'error');
    }
  };

  const submitForm = async (form, kind) => {
    if (!form.checkValidity()) {
      form.reportValidity();
      return;
    }
    const values = Object.fromEntries(new FormData(form).entries());
    if (values.company_website) {
      setFormState(form, 'success', 'Thank you.');
      return;
    }

    setFormState(form, 'loading', 'Sending securely…');
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ kind, ...values })
      });

      if (response.ok) {
        const message = kind === 'cv_request'
          ? 'Request received. The CV is not automatically published or downloaded from this website.'
          : 'Thanks—your message has been received. If the opportunity is a fit, I’ll continue the conversation through the contact details you provided.';
        setFormState(form, 'success', message);
        form.reset();
        track(kind === 'cv_request' ? 'cv_request_submitted' : 'contact_submitted', 'server');
        return;
      }

      if (![404, 405, 501, 503].includes(response.status)) throw new Error('delivery');
      window.location.href = buildMailto(kind, values);
      setFormState(form, 'success', 'Your email app is ready. Send the drafted message to complete your request.');
      track(kind === 'cv_request' ? 'cv_request_started' : 'contact_started', 'email_draft');
    } catch (error) {
      window.location.href = buildMailto(kind, values);
      setFormState(form, 'success', 'Your email app is ready. Send the drafted message to complete your request.');
      track(kind === 'cv_request' ? 'cv_request_started' : 'contact_started', 'email_draft');
    }
  };

  document.querySelector('[data-contact-form]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, 'contact');
  });
  document.querySelector('[data-cv-form]')?.addEventListener('submit', (event) => {
    event.preventDefault();
    submitForm(event.currentTarget, 'cv_request');
  });

  document.querySelectorAll('[data-open-cv]').forEach((button) => {
    button.addEventListener('click', () => {
      if (!cvDialog) return;
      lastDialogTrigger = button;
      cvDialog.showModal();
      document.body.classList.add('dialog-open');
      cvDialog.querySelector('input')?.focus();
      track('cv_request_opened', button.closest('footer') ? 'footer' : 'hero');
    });
  });
  document.querySelector('[data-close-cv]')?.addEventListener('click', () => cvDialog?.close());
  cvDialog?.addEventListener('click', (event) => {
    if (event.target === cvDialog) cvDialog.close();
  });
  cvDialog?.addEventListener('close', () => {
    document.body.classList.remove('dialog-open');
    lastDialogTrigger?.focus();
  });

  document.querySelectorAll('[data-track]').forEach((link) => {
    link.addEventListener('click', () => track('outbound_contact_click', link.dataset.track));
  });

  document.querySelectorAll('[data-current-year]').forEach((node) => {
    node.textContent = String(new Date().getFullYear());
  });

  const initCursor = () => {
    if (!finePointer || prefersReducedMotion) return;
    const dot = document.querySelector('.cursor-dot');
    const ring = document.querySelector('.cursor-ring');
    const label = ring?.querySelector('[data-cursor-label]');
    if (!dot || !ring || !label) return;
    document.documentElement.classList.add('has-custom-cursor');
    let pointerX = -100;
    let pointerY = -100;
    let ringX = -100;
    let ringY = -100;
    const interactiveSelector = 'a, button, summary, .partner-card, .case-card, .outcome-card, .tool-card, .company-card';
    const hideCursor = () => {
      document.documentElement.classList.remove('cursor-ready', 'cursor-active');
      label.textContent = '';
    };
    const getLabel = (target) => {
      if (target.matches('summary')) return target.parentElement?.open ? 'Close' : 'Open';
      if (target.matches('a[href^="#"]')) return target.getAttribute('href') === '#contact' ? 'Talk' : 'View';
      if (target.matches('a')) return 'Open';
      if (target.matches('button')) return target.matches('[data-sound-toggle]') ? 'Sound' : 'Select';
      return 'Explore';
    };
    window.addEventListener('pointermove', (event) => {
      pointerX = event.clientX;
      pointerY = event.clientY;
      document.documentElement.classList.add('cursor-ready');
      dot.style.transform = `translate3d(${pointerX}px, ${pointerY}px, 0) translate(-50%, -50%)`;
      const target = event.target.closest?.(interactiveSelector);
      document.documentElement.classList.toggle('cursor-active', Boolean(target));
      label.textContent = target ? getLabel(target) : '';
    }, { passive: true });
    document.documentElement.addEventListener('pointerleave', hideCursor);
    window.addEventListener('blur', hideCursor);
    document.addEventListener('visibilitychange', () => { if (document.hidden) hideCursor(); });
    cursorTicker = () => {
      ringX += (pointerX - ringX) * .14;
      ringY += (pointerY - ringY) * .14;
      ring.style.transform = `translate3d(${ringX}px, ${ringY}px, 0) translate(-50%, -50%)`;
    };
    if (window.gsap) gsap.ticker.add(cursorTicker);
    else {
      const renderFallback = () => {
        cursorTicker();
        requestAnimationFrame(renderFallback);
      };
      requestAnimationFrame(renderFallback);
    }
  };

  const initPointerMotion = () => {
    if (!finePointer || prefersReducedMotion) return;
    const cleanups = [];
    root.classList.add('pointer-motion-ready');

    document.querySelectorAll('.header-cta, .hero-actions .button').forEach((element) => {
      element.dataset.magnetic = 'true';
      const move = (event) => {
        const rect = element.getBoundingClientRect();
        const x = ((event.clientX - rect.left) / rect.width - .5) * 14;
        const y = ((event.clientY - rect.top) / rect.height - .5) * 12;
        if (window.gsap) gsap.to(element, { x, y, duration: .28, ease: 'power2.out', overwrite: 'auto' });
        else element.style.transform = `translate3d(${x}px, ${y}px, 0)`;
      };
      const reset = () => {
        if (window.gsap) gsap.to(element, { x: 0, y: 0, duration: .65, ease: 'elastic.out(1, .38)', overwrite: 'auto' });
        else element.style.transform = 'translate3d(0,0,0)';
      };
      element.addEventListener('pointermove', move, { passive: true });
      element.addEventListener('pointerleave', reset);
      element.addEventListener('blur', reset);
      cleanups.push(() => {
        element.removeEventListener('pointermove', move);
        element.removeEventListener('pointerleave', reset);
        element.removeEventListener('blur', reset);
      });
    });

    document.querySelectorAll('.partner-card, .case-card, .outcome-card, .tool-card, .company-card').forEach((card) => {
      const motionTarget = card.querySelector('[data-tilt-surface]') || card;
      let frame = null;
      let pointerX = 0;
      let pointerY = 0;
      let rect = null;
      const render = () => {
        frame = null;
        rect ||= motionTarget.getBoundingClientRect();
        const x = Math.min(1, Math.max(0, (pointerX - rect.left) / rect.width));
        const y = Math.min(1, Math.max(0, (pointerY - rect.top) / rect.height));
        card.style.setProperty('--spot-x', `${(x * 100).toFixed(1)}%`);
        card.style.setProperty('--spot-y', `${(y * 100).toFixed(1)}%`);
        if (Number.parseFloat(getComputedStyle(card).opacity) < .6) return;
        const rotateX = (.5 - y) * 4.5;
        const rotateY = (x - .5) * 4.5;
        motionTarget.style.transform = `perspective(950px) translate3d(0,-5px,0) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale(1.008)`;
      };
      const move = (event) => {
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (!frame) frame = window.requestAnimationFrame(render);
      };
      const enter = () => {
        rect = motionTarget.getBoundingClientRect();
        card.classList.add('is-tilting');
      };
      const leave = () => {
        if (frame) window.cancelAnimationFrame(frame);
        frame = null;
        rect = null;
        card.classList.remove('is-tilting');
        motionTarget.style.removeProperty('transform');
      };
      card.addEventListener('pointerenter', enter);
      card.addEventListener('pointermove', move, { passive: true });
      card.addEventListener('pointerleave', leave);
      cleanups.push(() => {
        card.removeEventListener('pointerenter', enter);
        card.removeEventListener('pointermove', move);
        card.removeEventListener('pointerleave', leave);
        leave();
      });
    });

    document.querySelectorAll('.case-section, .outcomes-section, .skills-section, .contact-section').forEach((section) => {
      let frame = null;
      let pointerX = 0;
      let pointerY = 0;
      const move = (event) => {
        pointerX = event.clientX;
        pointerY = event.clientY;
        if (frame) return;
        frame = window.requestAnimationFrame(() => {
          frame = null;
          const rect = section.getBoundingClientRect();
          const x = ((pointerX - rect.left) / rect.width) * 100;
          const y = ((pointerY - rect.top) / rect.height) * 100;
          section.style.setProperty('--section-x', `${x.toFixed(1)}%`);
          section.style.setProperty('--section-y', `${y.toFixed(1)}%`);
        });
      };
      section.addEventListener('pointermove', move, { passive: true });
      cleanups.push(() => section.removeEventListener('pointermove', move));
    });

    pointerMotionCleanup = () => {
      cleanups.forEach((cleanup) => cleanup());
      root.classList.remove('pointer-motion-ready');
    };
  };

  const revealHero = () => {
    if (heroRevealStarted || !window.gsap || prefersReducedMotion) return null;
    heroRevealStarted = true;

    const finishHero = () => {
      root.classList.add('hero-revealed');
      gsap.set(heroRevealSelector, { clearProps: 'opacity,transform,filter,visibility,willChange' });
      proofRelay?.measure?.();
      window.PortfolioBootstrap?.cancelFallback?.();
      scheduleRefresh();
    };

    const timeline = gsap.timeline({ defaults: { ease: 'power3.out' }, onComplete: finishHero });
    timeline
      .fromTo('.hero-topbar', { y: -18, opacity: 0 }, { y: 0, opacity: 1, duration: .38 }, 0)
      .fromTo('.hero-wordmark', { opacity: 0, y: 22 }, { opacity: .96, y: 0, duration: .62, ease: 'power2.out' }, .14)
      .fromTo('.hero-coil', { opacity: 0, y: -15 }, { opacity: .72, y: 0, duration: .48 }, .22)
      .fromTo('.hero-cutout', { opacity: 0, scale: .95, filter: 'blur(11px)' }, { opacity: 1, scale: 1, filter: 'blur(0px)', duration: .72, ease: 'power2.out' }, .27)
      .fromTo('.hero-eyebrow', { opacity: 0, y: 10 }, { opacity: 1, y: 0, duration: .34 }, .46)
      .fromTo('.hero-nav-group', { opacity: 0, y: 9 }, { opacity: 1, y: 0, duration: .35, stagger: .055 }, .5)
      .fromTo('.hero-headline', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .42 }, .6)
      .fromTo('.hero-card', { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: .38, stagger: .055 }, .69)
      .fromTo('.hero-corner', { opacity: 0, y: 9 }, { opacity: 1, y: 0, duration: .32, stagger: .05 }, .79);
    return timeline;
  };

  const initPageOnce = () => {
    if (pageInitialized) return;
    pageInitialized = true;
    initScrollMotion();
    initSplitReveals();
    initSectionMotion();
    initCaseRail();
    initConnectedMotion();
    initActiveNavigation();
    scheduleRefresh();
    requestAnimationFrame(() => {
      initRainbowScroll();
      scheduleRefresh();
    });
    document.fonts?.ready.then(scheduleRefresh);
  };

  const finishLoading = () => {
    if (loadSequenceStarted) return;
    loadSequenceStarted = true;
    initPageOnce();

    if (root.classList.contains('hero-revealed') || !window.gsap || prefersReducedMotion) {
      forceHeroFinal();
      return;
    }

    const heroTimeline = revealHero();
    loadTimeline = gsap.timeline({
      onComplete: () => {
        loadTimeline = null;
        window.PortfolioBootstrap?.cancelFallback?.();
      }
    });
    if (heroTimeline) loadTimeline.add(heroTimeline, 0);
    if (loader) {
      loadTimeline.to(loader, {
        yPercent: -100,
        duration: .68,
        ease: 'power3.inOut',
        onComplete: () => loader.remove()
      }, .08);
    }
  };

  initScrollProgress();
  initSound();
  initAttentionTitle();
  initDisclosureGroups();
  initCursor();
  initPointerMotion();
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    forceHeroFinal();
    initPageOnce();
    scheduleRefresh();
  });
  window.addEventListener('pagehide', (event) => {
    if (event.persisted) return;
    if (updateLenis && window.gsap) gsap.ticker.remove(updateLenis);
    if (cursorTicker && window.gsap) gsap.ticker.remove(cursorTicker);
    progressObserver?.disconnect();
    pointerMotionCleanup?.();
    document.documentElement.classList.remove('cursor-ready');
    if (refreshFrame) window.cancelAnimationFrame(refreshFrame);
    motionMedia?.revert();
    rainbowScroll?.destroy();
    lenis?.destroy?.();
  });

  const heroImage = document.querySelector('.hero-cutout');
  if (heroImage?.decode && !heroImage.complete) {
    Promise.race([
      heroImage.decode().catch(() => undefined),
      new Promise((resolve) => window.setTimeout(resolve, 1000))
    ]).then(finishLoading);
  } else finishLoading();
})();
