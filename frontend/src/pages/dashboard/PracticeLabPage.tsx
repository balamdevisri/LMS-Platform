import React from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { loader } from '@monaco-editor/react';
import { ProfessionalIDE } from '../../components/practice/ProfessionalIDE';

// Start downloading the editor while the page itself is still loading.
void loader.init().catch(() => {});

interface PracticeLabRouteState {
  code?: string;
  language?: string;
  fromTextCourse?: string;
}

export const PracticeLabPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as PracticeLabRouteState | null) || null;

  return (
    <ProfessionalIDE
      initialCode={state?.code}
      initialLanguage={state?.language}
      onBack={() =>
        state?.fromTextCourse
          ? navigate(`/dashboard/text-courses/${state.fromTextCourse}`)
          : navigate('/dashboard')
      }
    />
  );
};

export default PracticeLabPage;
