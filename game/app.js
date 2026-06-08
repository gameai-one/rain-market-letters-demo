(function () {
  const STORY_SURFACE_SRC = "../story/s1_story_surface.js";
  const ASSET_MANIFEST_SRC = "../assets/asset_manifest.json";
  const ALLOWED_BACKGROUND_ASSET_IDS = new Set([
    "bg_tea_stall_rain",
    "bg_repair_stall_rain",
    "bg_flower_stall_rain",
    "bg_market_gate_rain",
  ]);
  const ALLOWED_PORTRAIT_ASSET_IDS = new Set([
    "portrait_qiao_neutral",
    "portrait_rui_guarded",
    "portrait_miao_quiet",
  ]);
  const SCENE_BACKGROUND_FALLBACK = {
    tea_stall:
      "linear-gradient(180deg, rgba(12, 17, 22, 0.42), rgba(12, 17, 22, 0.76)), radial-gradient(circle at 22% 20%, rgba(199, 151, 91, 0.18), transparent 20%), linear-gradient(135deg, rgba(36, 58, 68, 0.7), rgba(16, 21, 28, 0.94))",
    repair_stall:
      "linear-gradient(180deg, rgba(10, 14, 19, 0.4), rgba(10, 14, 19, 0.78)), radial-gradient(circle at 75% 18%, rgba(92, 145, 191, 0.22), transparent 18%), linear-gradient(135deg, rgba(22, 44, 63, 0.74), rgba(13, 18, 27, 0.95))",
    flower_stall:
      "linear-gradient(180deg, rgba(12, 16, 20, 0.42), rgba(12, 16, 20, 0.78)), radial-gradient(circle at 68% 16%, rgba(160, 84, 84, 0.2), transparent 18%), linear-gradient(135deg, rgba(65, 38, 49, 0.72), rgba(14, 18, 26, 0.95))",
    gate:
      "linear-gradient(180deg, rgba(10, 14, 18, 0.36), rgba(10, 14, 18, 0.8)), radial-gradient(circle at 50% 14%, rgba(221, 168, 102, 0.18), transparent 16%), linear-gradient(135deg, rgba(36, 45, 57, 0.72), rgba(12, 16, 23, 0.95))",
  };

  function loadScript(src) {
    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = src;
      script.async = false;
      script.onload = resolve;
      script.onerror = function () {
        reject(new Error(`Failed to load story source: ${src}`));
      };
      document.head.appendChild(script);
    });
  }

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function requireStorySurface() {
    const story = window.__STORY_SURFACE__;
    if (!story) {
      throw new Error("Story story source missing: window.__STORY_SURFACE__");
    }
    if (!story.runtimeText || !story.runtimeText.choiceHints || !story.runtimeText.latestTalkPrefix) {
      throw new Error("Story story source incomplete: runtimeText bindings missing");
    }
    return story;
  }

  async function loadAssetManifest(src) {
    try {
      const response = await fetch(src, { cache: "no-store" });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }
      const payload = await response.json();
      return { payload, error: null };
    } catch (error) {
      return { payload: null, error };
    }
  }

  function normalizeAssetPath(filePath) {
    if (!filePath) {
      return "";
    }
    const normalized = filePath.replace(/^\.\//, "");
    if (/^(https?:|data:|\/|\.\.\/)/.test(normalized)) {
      return normalized;
    }
    if (normalized.startsWith("assets/")) {
      return `../${normalized}`;
    }
    return normalized;
  }

  function deriveSceneVisualBindings(manifestPayload) {
    const byScene = {};
    const issues = [];
    const assets = Array.isArray(manifestPayload && manifestPayload.assets) ? manifestPayload.assets : [];

    assets.forEach((asset) => {
      if (!ALLOWED_BACKGROUND_ASSET_IDS.has(asset.asset_id)) {
        return;
      }

      const sceneId = asset.story_scene_id || (Array.isArray(asset.story_ids) ? asset.story_ids[0] : "");
      if (!sceneId) {
        issues.push(`asset_missing_scene:${asset.asset_id}`);
        return;
      }

      if (!asset.file_path) {
        issues.push(`asset_missing_file_path:${asset.asset_id}`);
        return;
      }

      byScene[sceneId] = {
        sceneId,
        assetId: asset.asset_id,
        assetStatus: asset.status || "unknown",
        filePath: asset.file_path,
        runtimePath: normalizeAssetPath(asset.file_path),
        source: "manifest",
      };
    });

    return { byScene, issues };
  }

  function deriveScenePortraitBindings(manifestPayload) {
    const byScene = {};
    const issues = [];
    const assets = Array.isArray(manifestPayload && manifestPayload.assets) ? manifestPayload.assets : [];

    assets.forEach((asset) => {
      if (!ALLOWED_PORTRAIT_ASSET_IDS.has(asset.asset_id)) {
        return;
      }

      if (!asset.file_path) {
        issues.push(`portrait_missing_file_path:${asset.asset_id}`);
        return;
      }

      const sceneIds = Array.isArray(asset.story_ids)
        ? asset.story_ids.filter((storyId) => Object.prototype.hasOwnProperty.call(SCENE_BACKGROUND_FALLBACK, storyId))
        : [];

      if (!sceneIds.length) {
        issues.push(`portrait_missing_scene_story_id:${asset.asset_id}`);
        return;
      }

      sceneIds.forEach((sceneId) => {
        if (byScene[sceneId]) {
          issues.push(`portrait_duplicate_scene_binding:${sceneId}:${asset.asset_id}`);
          return;
        }

        byScene[sceneId] = {
          sceneId,
          assetId: asset.asset_id,
          assetStatus: asset.status || "unknown",
          filePath: asset.file_path,
          runtimePath: normalizeAssetPath(asset.file_path),
          source: "manifest",
          storyCharacterId: asset.story_character_id || "",
          storyIds: Array.isArray(asset.story_ids) ? asset.story_ids.slice() : [],
        };
      });
    });

    return { byScene, issues };
  }

  function matchesWhen(when, state) {
    if (!when) {
      return true;
    }

    if (when.clues && !when.clues.every((clueId) => state.clues[clueId])) {
      return false;
    }

    if (when.flags) {
      const flagsMatch = Object.entries(when.flags).every(
        ([flagKey, expected]) => state.flags[flagKey] === expected
      );
      if (!flagsMatch) {
        return false;
      }
    }

    return true;
  }

  function resolveVariantText(scene, state) {
    const matched = (scene.variants || []).find((variant) => matchesWhen(variant.when, state));
    return matched ? matched.text : scene.defaultVariant;
  }

  function resolveTalkResponse(action, state) {
    const matched = (action.responses || []).find((response) => matchesWhen(response.when, state));
    return matched || { text: action.defaultResponse, effects: [] };
  }

  function applyEffects(state, effects) {
    (effects || []).forEach((effect) => {
      if (Object.prototype.hasOwnProperty.call(effect, "flag")) {
        state.flags[effect.flag] = effect.value;
      }
    });
  }

  function clueRequirementsMet(action, state) {
    return !action.requires || action.requires.every((clueId) => state.clues[clueId]);
  }

  function choiceAvailable(choice, state) {
    return !choice.requires || choice.requires.every((clueId) => state.clues[clueId]);
  }

  function titleCase(value) {
    return String(value || "")
      .split(/[_\s-]+/)
      .filter(Boolean)
      .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
      .join(" ");
  }

  async function boot() {
    await loadScript(STORY_SURFACE_SRC);
    const story = requireStorySurface();
    const manifestResult = await loadAssetManifest(ASSET_MANIFEST_SRC);
    const CLUE_KEYS = Object.keys(story.initialState.clues);
    const FLAG_KEYS = Object.keys(story.initialState.flags);
    const sceneVisualBindings = manifestResult.payload
      ? deriveSceneVisualBindings(manifestResult.payload)
      : { byScene: {}, issues: [] };
    const scenePortraitBindings = manifestResult.payload
      ? deriveScenePortraitBindings(manifestResult.payload)
      : { byScene: {}, issues: [] };
    const ROUTE_DETAILS = story.routeDetails;
    const ENDINGS = story.endings;
    const SCENES = story.scenes;
    const CHOICES = story.choices;
    const RUNTIME_TEXT = story.runtimeText;
    const CLUE_CATALOG = Object.values(SCENES).reduce((catalog, scene) => {
      scene.inspect.forEach((action) => {
        catalog[action.clue] = {
          clue: action.clue,
          label: action.label,
          detail: action.detail,
          sceneId: Object.keys(SCENES).find((key) => SCENES[key] === scene) || "",
          sceneTitle: scene.title,
        };
      });
      return catalog;
    }, {});

    function initialState() {
      return clone(story.initialState);
    }

    const elements = {
      titleScreen: document.getElementById("title-screen"),
      startButton: document.getElementById("start-button"),
      sceneTabs: document.getElementById("scene-tabs"),
      routeLabel: document.getElementById("route-label"),
      visitedList: document.getElementById("visited-list"),
      sceneKicker: document.getElementById("scene-kicker"),
      sceneTitle: document.getElementById("scene-title"),
      sceneText: document.getElementById("scene-text"),
      sceneVariant: document.getElementById("scene-variant"),
      stageBackdrop: document.getElementById("stage-backdrop"),
      portraitFrame: document.getElementById("portrait-frame"),
      portraitImage: document.getElementById("portrait-image"),
      portraitStatus: document.getElementById("portrait-status"),
      speakerName: document.getElementById("speaker-name"),
      inspectActions: document.getElementById("inspect-actions"),
      talkActions: document.getElementById("talk-actions"),
      choiceHint: document.getElementById("choice-hint"),
      choiceActions: document.getElementById("choice-actions"),
      decidePanel: document.getElementById("decide-panel"),
      endingCard: document.getElementById("ending-card"),
      endingTitle: document.getElementById("ending-title"),
      endingText: document.getElementById("ending-text"),
      recordToggle: document.getElementById("record-toggle"),
      recordOverlay: document.getElementById("record-overlay"),
      recordClose: document.getElementById("record-close"),
      recordList: document.getElementById("record-list"),
      flagsList: document.getElementById("flags-list"),
      cluesList: document.getElementById("clues-list"),
      eventsLog: document.getElementById("events-log"),
      hooksLog: document.getElementById("hooks-log"),
      debugToggle: document.getElementById("debug-toggle"),
      devDrawer: document.getElementById("dev-drawer"),
    };

    let state = initialState();
    let events = [];
    let eventCounter = 0;
    let lastTalkResponse = "";
    let lastDialogue = {
      speaker: "",
      body: "",
      aside: "",
    };
    let typingToken = 0;
    let typingTimer = 0;
    const uiState = {
      started: false,
      recordOpen: false,
      debugOpen: false,
      lastRenderFingerprint: "",
    };
    const visualState = {
      manifest: {
        src: ASSET_MANIFEST_SRC,
        loaded: Boolean(manifestResult.payload),
        error: manifestResult.error ? manifestResult.error.message : "",
        issues: sceneVisualBindings.issues.concat(scenePortraitBindings.issues),
      },
    };

    function cloneState() {
      return clone(state);
    }

    function getCurrentPortraitBinding() {
      if (!visualState.manifest.loaded) {
        return {
          sceneId: state.scene,
          assetId: "",
          assetStatus: "manifest_unavailable",
          filePath: "",
          runtimePath: "",
          source: "manifest_error",
          storyCharacterId: "",
          storyIds: [],
          status: "manifest_unavailable",
          sceneBinding: state.scene,
          missingReason: visualState.manifest.error || "manifest_unavailable",
        };
      }

      const portraitBinding = scenePortraitBindings.byScene[state.scene];
      if (!portraitBinding) {
        return {
          sceneId: state.scene,
          assetId: "",
          assetStatus: "",
          filePath: "",
          runtimePath: "",
          source: "fallback",
          storyCharacterId: "",
          storyIds: [],
          status: "no_portrait_for_scene",
          sceneBinding: state.scene,
          missingReason: "no_portrait_for_scene",
        };
      }

      return {
        sceneId: portraitBinding.sceneId,
        assetId: portraitBinding.assetId,
        assetStatus: portraitBinding.assetStatus,
        filePath: portraitBinding.filePath,
        runtimePath: portraitBinding.runtimePath,
        source: portraitBinding.source,
        storyCharacterId: portraitBinding.storyCharacterId,
        storyIds: portraitBinding.storyIds.slice(),
        status: portraitBinding.assetStatus,
        sceneBinding: portraitBinding.sceneId,
        missingReason: "",
      };
    }

    function getCurrentVisualState() {
      const sceneBinding = sceneVisualBindings.byScene[state.scene];
      return {
        scene: state.scene,
        background: sceneBinding
          ? {
              sceneId: sceneBinding.sceneId,
              assetId: sceneBinding.assetId,
              assetStatus: sceneBinding.assetStatus,
              filePath: sceneBinding.filePath,
              runtimePath: sceneBinding.runtimePath,
              source: sceneBinding.source,
            }
          : {
              sceneId: state.scene,
              assetId: "",
              assetStatus: visualState.manifest.loaded ? "missing_binding" : "manifest_unavailable",
              filePath: "",
              runtimePath: "",
              source: visualState.manifest.loaded ? "fallback" : "manifest_error",
            },
        manifest: clone(visualState.manifest),
        portrait: getCurrentPortraitBinding(),
      };
    }

    function recordEvent(type, payload) {
      eventCounter += 1;
      events.push({
        seq: eventCounter,
        type,
        scene: state.scene,
        payload,
        snapshot: cloneState(),
      });
      window.__events = events;
    }

    function markStarted() {
      uiState.started = true;
      elements.titleScreen.classList.add("hidden");
    }

    function getDefaultSpeaker() {
      const portrait = getCurrentPortraitBinding();
      if (portrait.storyCharacterId) {
        return titleCase(portrait.storyCharacterId);
      }
      return SCENES[state.scene].title;
    }

    function setDialogue(body, aside, speaker) {
      lastDialogue = {
        body,
        aside,
        speaker,
      };
    }

    function syncDialogueToScene() {
      const scene = SCENES[state.scene];
      setDialogue(scene.text, resolveVariantText(scene, state), getDefaultSpeaker());
    }

    function startTypewriter(text) {
      typingToken += 1;
      const token = typingToken;
      if (typingTimer) {
        window.clearTimeout(typingTimer);
      }

      const reducedMotion =
        typeof window.matchMedia === "function" &&
        window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const fullText = String(text || "");

      if (reducedMotion || fullText.length < 18) {
        elements.sceneText.textContent = fullText;
        return;
      }

      let index = 0;
      elements.sceneText.textContent = "";

      function tick() {
        if (token !== typingToken) {
          return;
        }
        index += 3;
        elements.sceneText.textContent = fullText.slice(0, index);
        if (index < fullText.length) {
          typingTimer = window.setTimeout(tick, 14);
        }
      }

      tick();
    }

    function setScene(sceneId) {
      if (!SCENES[sceneId]) {
        throw new Error(`Unknown scene: ${sceneId}`);
      }
      markStarted();
      state.scene = sceneId;
      if (!state.visited.includes(sceneId)) {
        state.visited.push(sceneId);
      }
      syncDialogueToScene();
      recordEvent("scene_change", { scene: sceneId });
      render();
    }

    function getSceneInspectAction(clueId) {
      return Object.values(SCENES)
        .flatMap((scene) => scene.inspect)
        .find((action) => action.clue === clueId);
    }

    function inspectClue(clueId) {
      const action = getSceneInspectAction(clueId);
      if (!action) {
        throw new Error(`Unknown clue: ${clueId}`);
      }

      const sceneWithAction = Object.entries(SCENES).find(([, scene]) =>
        scene.inspect.some((item) => item.clue === clueId)
      );
      if (!sceneWithAction) {
        throw new Error(`Clue not bound to a scene: ${clueId}`);
      }

      const [sceneId] = sceneWithAction;
      if (state.scene !== sceneId) {
        setScene(sceneId);
      } else {
        markStarted();
      }

      if (!clueRequirementsMet(action, state)) {
        throw new Error(`Clue requirements not met: ${clueId}`);
      }

      state.clues[clueId] = true;
      applyEffects(state, action.effects);
      lastTalkResponse = action.detail;
      setDialogue(action.detail, resolveVariantText(SCENES[state.scene], state), getDefaultSpeaker());
      recordEvent("inspect_clue", { clue: clueId });
      render();
      return cloneState();
    }

    function talkTo(personId) {
      markStarted();
      const scene = SCENES[state.scene];
      const action = scene.talk.find((item) => item.id === personId);
      if (!action) {
        throw new Error(`Unknown talk action in scene ${state.scene}: ${personId}`);
      }
      const response = resolveTalkResponse(action, state);
      applyEffects(state, response.effects);
      lastTalkResponse = response.text;
      setDialogue(response.text, resolveVariantText(scene, state), getDefaultSpeaker());
      recordEvent("talk", { person: personId, response: lastTalkResponse });
      render();
      return lastTalkResponse;
    }

    function choose(routeId) {
      markStarted();
      if (!ENDINGS[routeId]) {
        throw new Error(`Unknown route: ${routeId}`);
      }
      if (state.scene !== "gate") {
        setScene("gate");
      }

      const choice = CHOICES.find((item) => item.id === routeId);
      if (!choice || !choiceAvailable(choice, state)) {
        throw new Error(`Choice unavailable: ${routeId}`);
      }

      state.route = routeId;
      state.ending = routeId;
      setDialogue(ENDINGS[routeId].text, resolveVariantText(SCENES[state.scene], state), getDefaultSpeaker());
      recordEvent("choice", { route: routeId });
      recordEvent("ending", { ending: routeId });
      render();
      return cloneState();
    }

    function commandButton(kind, action, onClick, disabled, suffix, active) {
      const button = document.createElement("button");
      button.type = "button";
      button.className = `command-button${active ? " is-active" : ""}`;
      button.disabled = disabled;
      button.dataset.testid = `${kind}-${suffix}`;
      button.innerHTML = `<span class="command-button__label">${action.label}</span>
        <span class="command-button__meta">${action.detail}</span>`;
      button.addEventListener("click", onClick);
      return button;
    }

    function attachTestId(element, testId) {
      element.dataset.testid = testId;
      return element;
    }

    function renderDialogue() {
      const fingerprint = [lastDialogue.speaker, lastDialogue.body, lastDialogue.aside].join("::");
      elements.speakerName.textContent = lastDialogue.speaker;
      elements.sceneVariant.textContent = lastDialogue.aside;

      if (uiState.lastRenderFingerprint !== fingerprint) {
        uiState.lastRenderFingerprint = fingerprint;
        startTypewriter(lastDialogue.body);
      }
    }

    function renderLists() {
      elements.visitedList.innerHTML = "";
      state.visited.forEach((sceneId) => {
        const item = attachTestId(document.createElement("li"), `visited-${sceneId}`);
        item.textContent = SCENES[sceneId].title;
        elements.visitedList.appendChild(item);
      });

      elements.flagsList.innerHTML = "";
      FLAG_KEYS.forEach((key) => {
        const item = attachTestId(document.createElement("li"), `flag-${key}`);
        item.textContent = `${key}: ${String(state.flags[key])}`;
        elements.flagsList.appendChild(item);
      });

      elements.cluesList.innerHTML = "";
      CLUE_KEYS.forEach((key) => {
        const item = attachTestId(document.createElement("li"), `clue-${key}`);
        item.textContent = `${key}: ${String(state.clues[key])}`;
        elements.cluesList.appendChild(item);
      });

      elements.eventsLog.textContent = JSON.stringify(events, null, 2);
      elements.hooksLog.textContent = JSON.stringify(
        {
          state: window.getState(),
          visualState: window.getVisualState(),
          latestTalkResponse: lastTalkResponse,
        },
        null,
        2
      );
    }

    function renderRecord() {
      const collected = CLUE_KEYS.filter((clueId) => state.clues[clueId]).map((clueId) => CLUE_CATALOG[clueId]);
      elements.recordList.innerHTML = "";

      if (!collected.length) {
        const empty = document.createElement("div");
        empty.className = "record-empty";
        empty.innerHTML = "<p>No clue has been collected yet.</p>";
        elements.recordList.appendChild(empty);
        return;
      }

      collected.forEach((clue) => {
        const card = document.createElement("article");
        card.className = "record-entry";
        card.innerHTML = `<strong>${clue.label}</strong>
          <span>${clue.detail}</span>`;
        elements.recordList.appendChild(card);
      });
    }

    function renderSceneRail() {
      elements.sceneTabs.innerHTML = "";
      Object.keys(SCENES).forEach((sceneId) => {
        const scene = SCENES[sceneId];
        elements.sceneTabs.appendChild(
          commandButton(
            "scene-tab",
            { label: scene.title, detail: scene.kicker },
            () => setScene(sceneId),
            false,
            sceneId,
            state.scene === sceneId
          )
        );
      });
      elements.routeLabel.textContent = ROUTE_DETAILS[state.route];
    }

    function renderCurrentScene() {
      const scene = SCENES[state.scene];
      elements.sceneKicker.textContent = scene.kicker;
      elements.sceneTitle.textContent = scene.title;

      elements.inspectActions.innerHTML = "";
      scene.inspect.forEach((action) => {
        const disabled = state.clues[action.clue] || !clueRequirementsMet(action, state);
        elements.inspectActions.appendChild(
          commandButton(
            "inspect",
            action,
            () => inspectClue(action.clue),
            disabled,
            action.clue,
            false
          )
        );
      });

      elements.talkActions.innerHTML = "";
      scene.talk.forEach((action) => {
        elements.talkActions.appendChild(
          commandButton("talk", action, () => talkTo(action.id), false, action.id, false)
        );
      });

      renderDialogue();
    }

    function renderChoices() {
      elements.choiceActions.innerHTML = "";
      const atGate = state.scene === "gate";
      elements.choiceHint.textContent = atGate
        ? RUNTIME_TEXT.choiceHints.atGate
        : RUNTIME_TEXT.choiceHints.awayFromGate;

      elements.decidePanel.classList.toggle("hidden", !atGate && !state.ending);

      CHOICES.forEach((choiceDef) => {
        const disabled = !atGate || !choiceAvailable(choiceDef, state) || Boolean(state.ending);
        elements.choiceActions.appendChild(
          commandButton(
            "choice",
            choiceDef,
            () => choose(choiceDef.id),
            disabled,
            choiceDef.id,
            false
          )
        );
      });
    }

    function renderVisuals() {
      const currentVisuals = getCurrentVisualState();
      const background = currentVisuals.background;
      const portrait = currentVisuals.portrait;

      if (background.runtimePath) {
        elements.stageBackdrop.style.backgroundImage = `linear-gradient(180deg, rgba(6, 9, 13, 0.2), rgba(6, 9, 13, 0.58)), url("${background.runtimePath}")`;
      } else {
        elements.stageBackdrop.style.backgroundImage = SCENE_BACKGROUND_FALLBACK[state.scene];
      }

      if (portrait.status === "candidate" && portrait.runtimePath) {
        elements.portraitImage.src = portrait.runtimePath;
        elements.portraitImage.alt = `${titleCase(portrait.storyCharacterId || portrait.assetId)} portrait`;
        elements.portraitImage.hidden = false;
        elements.portraitFrame.dataset.portraitState = "candidate";
        elements.portraitStatus.textContent = titleCase(portrait.storyCharacterId || "portrait");
      } else {
        elements.portraitImage.removeAttribute("src");
        elements.portraitImage.alt = "";
        elements.portraitImage.hidden = true;
        elements.portraitFrame.dataset.portraitState = portrait.status;
        elements.portraitStatus.textContent =
          portrait.status === "manifest_unavailable"
            ? "Portrait data unavailable in this runtime."
            : "No portrait in this scene.";
      }
    }

    function renderEnding() {
      if (!state.ending) {
        elements.endingCard.classList.add("hidden");
        return;
      }
      const ending = ENDINGS[state.ending];
      elements.endingTitle.textContent = ending.title;
      elements.endingText.textContent = ending.text;
      elements.endingCard.classList.remove("hidden");
    }

    function render() {
      renderVisuals();
      renderSceneRail();
      renderCurrentScene();
      renderChoices();
      renderEnding();
      renderRecord();
      renderLists();

      elements.recordOverlay.classList.toggle("hidden", !uiState.recordOpen);
      elements.devDrawer.classList.toggle("hidden", !uiState.debugOpen);
      if (uiState.started) {
        elements.titleScreen.classList.add("hidden");
      }
    }

    function reset() {
      state = initialState();
      events = [];
      window.__events = events;
      eventCounter = 0;
      lastTalkResponse = "";
      uiState.lastRenderFingerprint = "";
      uiState.recordOpen = false;
      uiState.debugOpen = false;
      uiState.started = false;
      syncDialogueToScene();
      recordEvent("scene_change", { scene: state.scene, reset: true });
      render();
      return cloneState();
    }

    function runRoute(routeId) {
      const allowedRoutes = CHOICES.map((choice) => choice.id);
      if (!allowedRoutes.includes(routeId)) {
        throw new Error(`Unknown scripted route: ${routeId}`);
      }
      reset();
      markStarted();
      inspectClue("qiao_letter_fragment");
      talkTo("aunt_qiao");
      setScene("repair_stall");
      inspectClue("repair_receipt");
      talkTo("rui");
      inspectClue("radio_recording_note");
      setScene("flower_stall");
      inspectClue("flower_ribbon");
      inspectClue("sealed_letter");
      talkTo("miao");
      setScene("gate");
      inspectClue("market_gate_notice");
      talkTo("gate_memory");
      choose(routeId);
      return cloneState();
    }

    function getAvailableChoices() {
      return CHOICES.filter((choice) => choiceAvailable(choice, state)).map((choice) => choice.id);
    }

    function getSceneSummary() {
      const scene = SCENES[state.scene];
      return {
        scene: state.scene,
        title: scene.title,
        inspectable: scene.inspect
          .filter((action) => !state.clues[action.clue] && clueRequirementsMet(action, state))
          .map((action) => action.clue),
        talkable: scene.talk.map((action) => action.id),
        choices: getAvailableChoices(),
      };
    }

    window.__events = events;
    window.getState = function getState() {
      return cloneState();
    };
    window.getVisualState = function getVisualState() {
      return getCurrentVisualState();
    };
    window.api = {
      reset,
      goTo: setScene,
      moveTo: setScene,
      inspect: inspectClue,
      talk: talkTo,
      choose,
      getState: () => cloneState(),
      getEvents: () => events.slice(),
      getSceneSummary,
      getVisualState: () => getCurrentVisualState(),
      getAvailableChoices,
      runRoute,
      runAllRoutes: function runAllRoutes() {
        return ["protect_pact", "expose_pact", "ask_more_proof"].map((routeId) => ({
          route: routeId,
          finalState: runRoute(routeId),
          availableChoices: getAvailableChoices(),
          eventTypes: events.map((event) => event.type),
        }));
      },
    };

    elements.startButton.addEventListener("click", function () {
      markStarted();
      render();
    });

    elements.recordToggle.addEventListener("click", function () {
      markStarted();
      uiState.recordOpen = !uiState.recordOpen;
      render();
    });

    elements.recordClose.addEventListener("click", function () {
      uiState.recordOpen = false;
      render();
    });

    elements.recordOverlay.addEventListener("click", function (event) {
      if (event.target === elements.recordOverlay) {
        uiState.recordOpen = false;
        render();
      }
    });

    elements.debugToggle.addEventListener("click", function () {
      uiState.debugOpen = !uiState.debugOpen;
      render();
    });

    elements.devDrawer.addEventListener("click", function (event) {
      if (event.target === elements.devDrawer) {
        uiState.debugOpen = false;
        render();
      }
    });

    reset();
  }

  boot().catch((error) => {
    console.error(error);
    document.body.innerHTML = `<pre data-testid="boot-error">${error.message}</pre>`;
  });
})();
