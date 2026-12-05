import { useCallback, useRef, useState } from 'react';
import Header from './components/Header.jsx';
import HomeScreen from './components/HomeScreen.jsx';
import SubmitScreen from './components/SubmitScreen.jsx';
import AnalysingScreen from './components/AnalysingScreen.jsx';
import ReportScreen from './components/ReportScreen.jsx';
import HelpScreen from './components/HelpScreen.jsx';

/**
 * Small single-page app. Navigation is a simple screen state machine — later
 * stages can swap in a router without touching the individual screens.
 */
export default function App() {
  const [screen, setScreen] = useState({ name: 'home' });
  const [lastReport, setLastReport] = useState(null);
  const submitKey = useRef(0);

  const goHome = useCallback(() => setScreen({ name: 'home' }), []);
  const openHelp = useCallback(() => setScreen({ name: 'help' }), []);

  const openSubmit = useCallback((tab = 'message', prefill = '') => {
    submitKey.current += 1;
    setScreen({ name: 'submit', tab, prefill, key: submitKey.current });
  }, []);

  const startAnalysis = useCallback((payload) => {
    setScreen({ name: 'analysing', payload });
  }, []);

  const showReport = useCallback((report) => {
    setLastReport(report);
    setScreen({ name: 'report', report });
  }, []);

  let content;
  switch (screen.name) {
    case 'submit':
      content = (
        <SubmitScreen
          key={screen.key}
          initialTab={screen.tab}
          prefill={screen.prefill}
          onAnalyse={startAnalysis}
          onBack={goHome}
        />
      );
      break;
    case 'analysing':
      content = (
        <AnalysingScreen
          payload={screen.payload}
          onDone={showReport}
          onPasteText={() => openSubmit('message')}
          onGoHome={goHome}
        />
      );
      break;
    case 'report':
      content = (
        <ReportScreen
          report={screen.report}
          onCheckAnother={() => openSubmit('message')}
          onGoHome={goHome}
          onOpenHelp={openHelp}
        />
      );
      break;
    case 'help':
      content = (
        <HelpScreen
          report={lastReport}
          onBack={goHome}
          onCheckOffer={() => openSubmit('message')}
        />
      );
      break;
    case 'home':
    default:
      content = (
        <HomeScreen
          onChoosePaste={() => openSubmit('message')}
          onChooseImage={() => openSubmit('image')}
          onTrySample={() => openSubmit('message')}
          onOpenHelp={openHelp}
        />
      );
  }

  return (
    <>
      <Header onOpenHelp={openHelp} />
      {content}
      <footer className="app-footer">
        Nivesh.ai · Preliminary screening, not financial advice.
      </footer>
    </>
  );
}
