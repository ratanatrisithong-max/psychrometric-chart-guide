import { InputPair, PsychroWarningCode } from '../lib/psychrometrics';

export type Language = 'th' | 'en';

export interface GuideStepText {
  step: number;
  shortTitle: string;
  title: string;
  summary: string;
  actionHint: string;
}

export interface Translations {
  appTitle: string;
  appSubtitle: string;
  units: {
    IP: string;
    SI: string;
    db: { IP: string; SI: string };
    wb: { IP: string; SI: string };
    dp: { IP: string; SI: string };
    rh: string;
    w: { IP: string; SI: string };
    wSecondary: { IP: string; SI: string };
    h: { IP: string; SI: string };
    v: { IP: string; SI: string };
    airflow: { IP: string; SI: string };
    power: { IP: string; SI: string };
    pressure: { IP: string; SI: string };
    altitude: { IP: string; SI: string };
  };
  toolbar: {
    guide: string;
    fullscreen: string;
    exitFullscreen: string;
    hidePanel: string;
    showPanel: string;
    share: string;
    copied: string;
    exportPng: string;
    darkChrome: string;
    lightChrome: string;
    resetZoom: string;
    zoomIn: string;
    zoomOut: string;
    formulas: string;
    statesTable: string;
    newProblem: string;
    snapGrid: string;
    copyValues: string;
    copiedShort: string;
  };
  layers: {
    rh: string;
    wb: string;
    h: string;
    v: string;
    secondaryW: { IP: string; SI: string };
    protractor: string;
    dimGrid: string;
  };
  tabs: {
    state: string;
    process: string;
    guide: string;
  };
  inputPanel: {
    title: string;
    inputPair: string;
    pairLabels: Record<InputPair, string>;
    pinPoint: string;
    pointLabelPlaceholder: string;
    propertiesTitle: string;
    clickChartHint: string;
    advancedTitle: string;
    seaLevelLocked: string;
    unlockAltitude: string;
    resetSeaLevel: string;
    altitudeLabel: string;
    pressureLabel: string;
    warnings: Record<PsychroWarningCode, string>;
  };
  props: {
    db: string;
    wb: string;
    rh: string;
    w: string;
    dp: string;
    h: string;
    v: string;
  };
  processPanel: {
    pinnedPointsTitle: string;
    noPinnedHint: string;
    clearAll: string;
    addCurrentPoint: string;
    modeTitle: string;
    modes: {
      two_point: string;
      mixing: string;
      coil: string;
    };
    fromPoint: string;
    toPoint: string;
    roomPoint: string;
    supplyPoint: string;
    oaPoint: string;
    airflowLabel: string;
    oaFractionLabel: string;
    resultsTitle: string;
    needTwoPoints: string;
    metrics: {
      deltaDb: string;
      deltaW: string;
      deltaH: string;
      dhDw: string;
      shr: string;
      qs: string;
      ql: string;
      qt: string;
      tons: string;
      adp: string;
      bf: string;
      cf: string;
      mixedState: string;
      roomLoad: string;
      oaLoad: string;
      coilLoad: string;
      rshr: string;
      cshr: string;
      noAdp: string;
    };
  };
  guideUI: {
    stepLabel: string;
    prev: string;
    next: string;
    play: string;
    pause: string;
    close: string;
    openGuide: string;
    steps: GuideStepText[];
  };
  mobile: {
    openControls: string;
    closeControls: string;
  };
  footer: {
    disclaimer: string;
  };
}
