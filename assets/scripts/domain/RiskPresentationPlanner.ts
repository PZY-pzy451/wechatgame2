import {
  deriveRiskIndicator,
  type RiskIndicator,
  type RiskIndicatorInput,
} from './RiskIndicator';

export type RiskPackState = 'empty' | 'intact' | 'cracked' | 'breaking';
export type RiskRouteState = 'clear' | 'tight' | 'late';

export interface RiskPresentation extends RiskIndicator {
  readonly lossAmount: number;
  readonly timeMarginSeconds: number;
  readonly returnProgress: number;
  readonly packState: RiskPackState;
  readonly routeState: RiskRouteState;
}

export function deriveRiskPresentation(input: RiskIndicatorInput): RiskPresentation {
  const indicator = deriveRiskIndicator(input);
  const remainingSeconds = Number.isFinite(input.remainingSeconds)
    ? Math.max(0, input.remainingSeconds)
    : 0;
  const timeMarginSeconds = roundToTenth(remainingSeconds - indicator.returnSeconds);
  const returnProgress = Math.max(
    0,
    Math.min(1, indicator.returnSeconds / Math.max(remainingSeconds, 0.1)),
  );

  switch (indicator.severity) {
    case 'empty':
      return {
        ...indicator,
        lossAmount: 0,
        timeMarginSeconds,
        returnProgress,
        packState: 'empty',
        routeState: 'clear',
      };
    case 'safe':
      return {
        ...indicator,
        lossAmount: indicator.droppedAmount,
        timeMarginSeconds,
        returnProgress,
        packState: 'intact',
        routeState: 'clear',
      };
    case 'caution':
      return {
        ...indicator,
        lossAmount: indicator.droppedAmount,
        timeMarginSeconds,
        returnProgress,
        packState: 'cracked',
        routeState: 'tight',
      };
    case 'danger':
      return {
        ...indicator,
        lossAmount: indicator.droppedAmount,
        timeMarginSeconds,
        returnProgress,
        packState: 'breaking',
        routeState: 'late',
      };
  }
}

function roundToTenth(value: number): number {
  return Math.round(value * 10) / 10;
}
