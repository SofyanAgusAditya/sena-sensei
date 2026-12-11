import { useCallback, useEffect, useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { BunpoView } from './components/BunpoView';
import { ChapterDetailView } from './components/ChapterDetailView';
import { ChoukaiSessionView } from './components/ChoukaiSessionView';
import { DokkaiSessionView } from './components/DokkaiSessionView';
import { HomeView } from './components/HomeView';
import { KanaView } from './components/KanaView';
import { KanjiView } from './components/KanjiView';
import { PathView } from './components/PathView';
import { ProfileView } from './components/ProfileView';
import { QuizView } from './components/QuizView';
import { ReviewView } from './components/ReviewView';
import { Sidebar } from './components/Sidebar';
import { SplashScreen } from './components/SplashScreen';
import { StatsView } from './components/StatsView';
import { UpdatePromptModal } from './components/UpdatePromptModal';
import { VocabView } from './components/VocabView';
import { useLearningStore } from './hooks/useLearningStore';
import { usePwaUpdate } from './hooks/usePwaUpdate';
import { getLeechSrsItems } from './services/srsService';
import type { QuizSourceMode, SubView, TabId } from './types/learning';
import { stopSpeech } from './utils/speech';

export function App() {
  const {
    progress,
    srsMap,
    dataPool,
    toggleChapterComplete,
    markChoukaiComplete,
    markDokkaiComplete,
    rateSrsCard,
    enrollSrsItem,
    suspendSrsCard,
    unsuspendSrsCard,
    removeSrsCard,
    recordQuizOutcome,
    recordPracticeAnswer,
    toggleBookmarkVocab,
    addCustomVocab,
    deleteCustomVocab,
    addCustomKanji,
    deleteCustomKanji,
    addCustomBunpo,
    deleteCustomBunpo,
    setDarkMode,
    setShowFurigana,
    setSpeechRate,
    setPreferredVoiceURI,
    setHapticEnabled,
    markBackupCompleted,
    setDailyNewCardLimit,
    setMaxReviewPerSession,
    setUserName,
    setAvatarDataUrl,
    exportBackupJson,
    importBackupJson,
    resetProgress,
  } = useLearningStore();

  const [activeTab, setActiveTab] = useState<TabId>('home');
  const [subView, setSubView] = useState<SubView | null>(null);
  const [quizInitialMode, setQuizInitialMode] =
    useState<QuizSourceMode>('chapters');
  const [isQuizPlaying, setIsQuizPlaying] = useState(false);
  const [scrollProfileToBackup, setScrollProfileToBackup] = useState(false);
  const [showSplash, setShowSplash] = useState(true);
  const pwaUpdate = usePwaUpdate();
  const leechCount = getLeechSrsItems(srsMap).length;

  const handleSplashFinish = useCallback(() => {
    setShowSplash(false);
  }, []);

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' });
    stopSpeech();
  }, [activeTab, subView]);

  const handleSelectTab = (tab: TabId) => {
    if (tab === 'quiz') {
      setQuizInitialMode('chapters');
    }
    setSubView(null);
    setActiveTab(tab);
  };

  const handleOpenSubView = (view: SubView) => {
    if (view.type === 'chapter') {
      setActiveTab('path');
    }
    setSubView(view);
  };

  const handleStartWrongQuiz = () => {
    setSubView(null);
    setQuizInitialMode('wrong');
    setActiveTab('quiz');
  };

  const renderContent = () => {
    if (subView) {
      switch (subView.type) {
        case 'chapter':
          return (
            <ChapterDetailView
              chapter={subView.chapter}
              initialTab={subView.initialTab}
              progress={progress}
              dataPool={dataPool}
              onBack={() => setSubView(null)}
              onSetShowFurigana={setShowFurigana}
              onToggleBookmarkVocab={toggleBookmarkVocab}
              onToggleChapterComplete={toggleChapterComplete}
              onMarkChoukaiComplete={markChoukaiComplete}
              onMarkDokkaiComplete={markDokkaiComplete}
            />
          );
        case 'choukai':
          return (
            <ChoukaiSessionView
              progress={progress}
              onBack={() => setSubView(null)}
              onMarkChoukaiComplete={markChoukaiComplete}
            />
          );
        case 'dokkai':
          return (
            <DokkaiSessionView
              progress={progress}
              onBack={() => setSubView(null)}
              onSetShowFurigana={setShowFurigana}
              onMarkDokkaiComplete={markDokkaiComplete}
            />
          );
        case 'review':
          return (
            <ReviewView
              key={`${subView.mode ?? 'standard'}-${subView.maxCards ?? 'all'}`}
              progress={progress}
              srsMap={srsMap}
              dataPool={dataPool}
              sessionLimit={subView.maxCards}
              mode={subView.mode}
              onBack={() => setSubView(null)}
              onSetShowFurigana={setShowFurigana}
              onRateSrsCard={rateSrsCard}
              onSuspendSrsCard={suspendSrsCard}
              onRemoveSrsCard={removeSrsCard}
              onOpenPath={() => {
                setSubView(null);
                setActiveTab('path');
              }}
            />
          );
        case 'stats':
          return (
            <StatsView
              progress={progress}
              srsMap={srsMap}
              dataPool={dataPool}
              onBack={() => setSubView(null)}
              onStartLeechReview={() =>
                setSubView({ type: 'review', mode: 'leech' })
              }
              onSuspendSrsCard={suspendSrsCard}
              onUnsuspendSrsCard={unsuspendSrsCard}
            />
          );
        case 'kanji':
          return (
            <KanjiView
              kanjiList={dataPool.kanji}
              srsMap={srsMap}
              speechRate={progress.speechRate}
              onBack={() => setSubView(null)}
              onEnrollKanjiToSrs={(kanjiId) =>
                enrollSrsItem(kanjiId, 'kanji')
              }
              onAddCustomKanji={addCustomKanji}
              onDeleteCustomKanji={deleteCustomKanji}
            />
          );
        case 'vocab':
          return (
            <VocabView
              vocabList={dataPool.vocab}
              progress={progress}
              onBack={() => setSubView(null)}
              onSetShowFurigana={setShowFurigana}
              onToggleBookmarkVocab={toggleBookmarkVocab}
              onAddCustomVocab={addCustomVocab}
              onDeleteCustomVocab={deleteCustomVocab}
            />
          );
        case 'bunpo':
          return (
            <BunpoView
              bunpoList={dataPool.bunpo}
              progress={progress}
              onBack={() => setSubView(null)}
              onSetShowFurigana={setShowFurigana}
              onOpenChapter={(chapter) => {
                setActiveTab('path');
                setSubView({
                  type: 'chapter',
                  chapter,
                  initialTab: 'bunpo',
                });
              }}
              onAddCustomBunpo={addCustomBunpo}
              onDeleteCustomBunpo={deleteCustomBunpo}
            />
          );
      }
    }

    switch (activeTab) {
      case 'home':
        return (
          <HomeView
            progress={progress}
            srsMap={srsMap}
            dataPool={dataPool}
            onNavigateTab={handleSelectTab}
            onOpenSubView={handleOpenSubView}
            onStartWrongQuiz={handleStartWrongQuiz}
            onOpenBackupSection={() => {
              setSubView(null);
              setScrollProfileToBackup(true);
              setActiveTab('profile');
            }}
          />
        );
      case 'path':
        return (
          <PathView
            progress={progress}
            dataPool={dataPool}
            onOpenSubView={handleOpenSubView}
          />
        );
      case 'quiz':
        return (
          <QuizView
            progress={progress}
            srsMap={srsMap}
            dataPool={dataPool}
            initialSourceMode={quizInitialMode}
            onRecordQuizOutcome={recordQuizOutcome}
            onRecordPracticeAnswer={recordPracticeAnswer}
            onOpenReview={() => handleOpenSubView({ type: 'review' })}
            onQuizPlayingChange={setIsQuizPlaying}
          />
        );
      case 'kana':
        return (
          <KanaView
            dataPool={dataPool}
            speechRate={progress.speechRate}
            hapticEnabled={progress.hapticEnabled}
            onRecordKanaAnswer={(isCorrect) =>
              recordPracticeAnswer('kana', isCorrect, 0)
            }
            onOpenSubView={handleOpenSubView}
          />
        );
      case 'profile':
        return (
          <ProfileView
            progress={progress}
            leechCount={leechCount}
            onOpenStats={() => handleOpenSubView({ type: 'stats' })}
            onSetDarkMode={setDarkMode}
            onSetShowFurigana={setShowFurigana}
            onSetSpeechRate={setSpeechRate}
            onSetPreferredVoiceURI={setPreferredVoiceURI}
            onSetHapticEnabled={setHapticEnabled}
            onSetDailyNewCardLimit={setDailyNewCardLimit}
            onSetMaxReviewPerSession={setMaxReviewPerSession}
            onSetUserName={setUserName}
            onSetAvatarDataUrl={setAvatarDataUrl}
            onExportBackup={exportBackupJson}
            onMarkBackupCompleted={markBackupCompleted}
            onImportBackup={importBackupJson}
            onResetProgress={resetProgress}
            pwaUpdate={pwaUpdate}
            scrollToBackup={scrollProfileToBackup}
            onDidScrollToBackup={() => setScrollProfileToBackup(false)}
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0F172A] text-slate-900 dark:text-slate-100 transition-colors overflow-x-clip">
      {showSplash && <SplashScreen onFinish={handleSplashFinish} />}
      <div className="min-h-screen flex">
        <Sidebar
          activeTab={activeTab}
          streak={progress.streak}
          xp={progress.xp}
          onSelectTab={handleSelectTab}
        />
        <div className="flex-1 min-w-0">
          <main className="w-full max-w-5xl mx-auto px-4 md:px-8 py-4 md:py-6 pb-24 md:pb-10">
            {renderContent()}
          </main>
        </div>
      </div>
      {!(activeTab === 'quiz' && subView === null && isQuizPlaying) && (
        <BottomNav activeTab={activeTab} onSelectTab={handleSelectTab} />
      )}
      {!showSplash && pwaUpdate.showPrompt && (
        <UpdatePromptModal
          isUpdating={pwaUpdate.isUpdating}
          onDismiss={pwaUpdate.dismissPrompt}
          onUpdate={() => void pwaUpdate.applyUpdate()}
        />
      )}
    </div>
  );
}

export default App;
