/**
 * NetDetect Phase 3 Stage 3.2 Checkpoints 1–4
 * Features Export Surface
 */

export * from './types/troubleshooting.ts';
export * from './types/decision.ts';
export * from './engine/sourceNormalizer.ts';
export * from './engine/evidenceExtractor.ts';
export * from './engine/decisionEngine.ts';
export * from './rules/profileDefinitions.ts';

// Checkpoint 4: UI Components
export { TroubleshootingView } from './components/TroubleshootingView.tsx';
export { ProblemCard } from './components/ProblemCard.tsx';
export { EvidenceInspector } from './components/EvidenceInspector.tsx';

// Checkpoint 5: Remediation Guidance & Feedback Components
export * from './remediation/remediationProfiles.ts';
export { RemediationChecklist } from './components/RemediationChecklist.tsx';
export { FeedbackWidget } from './components/FeedbackWidget.tsx';
