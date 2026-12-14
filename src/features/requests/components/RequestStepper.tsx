import React from 'react';
import { useLanguage } from '../../../useLanguage';
import type { RequestStageKey } from '../types/request.types';

interface RequestStepperProps {
  stage: RequestStageKey | 'completed';
  status?: string;
}

export const RequestStepper: React.FC<RequestStepperProps> = ({ stage, status }) => {
  const { lang } = useLanguage();
  const isEn = lang === 'en';

  const isCompleted = status === 'completed' || stage === 'completed';
  const step1Done = true;
  const step2Done = stage === 'approved' || isCompleted;
  const step2Current = stage === 'review' && !isCompleted;
  const step3Done = stage === 'approved' || isCompleted;
  const step4Done = isCompleted;

  return (
    <div className="req-stepper">
      <div className="req-step-item">
        <span className={`req-step-dot ${step1Done ? 'is-green' : ''}`}>✓</span>
        <span className="req-step-label is-active">
          {isEn ? 'Submitted' : 'Trimis'}
        </span>
      </div>

      <div className={`req-step-connector ${step2Current || step2Done ? 'is-warm' : ''}`} />

      <div className="req-step-item">
        <span
          className={`req-step-dot ${
            step2Done ? 'is-green' : step2Current ? 'is-current' : ''
          }`}
        >
          {step2Done ? '✓' : '2'}
        </span>
        <span
          className={`req-step-label ${
            step2Current || step2Done ? 'is-active' : ''
          }`}
        >
          {isEn ? 'In review' : 'În analiză'}
        </span>
      </div>

      <div className={`req-step-connector ${step3Done ? 'is-green' : ''}`} />

      <div className="req-step-item">
        <span className={`req-step-dot ${step3Done ? 'is-green' : ''}`}>
          {step3Done ? '✓' : '3'}
        </span>
        <span className={`req-step-label ${step3Done ? 'is-active' : ''}`}>
          {isEn ? 'Approved' : 'Aprobat'}
        </span>
      </div>

      <div className={`req-step-connector ${step4Done ? 'is-green' : ''}`} />

      <div className="req-step-item">
        <span className={`req-step-dot ${step4Done ? 'is-green' : ''}`}>
          {step4Done ? '✓' : '4'}
        </span>
        <span className={`req-step-label ${step4Done ? 'is-active' : ''}`}>
          {isEn ? 'Completed' : 'Finalizat'}
        </span>
      </div>
    </div>
  );
};

export default RequestStepper;