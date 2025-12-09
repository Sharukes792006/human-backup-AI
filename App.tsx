
import React, { useState, useEffect } from 'react';
import { analyzePersonality, getChatResponse, scrubPii } from './services/geminiService';
import type { ChatMessage, PersonalityProfile } from './types';
import { Header } from './components/Header';
import { DataInputPanel } from './components/DataInputPanel';
import { ChatPanel } from './components/ChatPanel';
import { DashboardPanel } from './components/DashboardPanel';
import { MemoryActions } from './components/MemoryActions';
import { UploadPage } from './components/UploadPage';
import { ChatPage } from './components/ChatPage';
import { Icon } from './components/Icon';
import { ICONS } from './constants';

type ActiveView = 'chat' | 'dashboard';

const App: React.FC = () => {
    const [sourceText, setSourceText] = useState<string>('');
    const [personToCloneInput, setPersonToCloneInput] = useState<string>('');
    const [clonedPersonName, setClonedPersonName] = useState<string | null>(null);
    const [personalityProfile, setPersonalityProfile] = useState<PersonalityProfile | null>(null);
    const [chatHistory, setChatHistory] = useState<ChatMessage[]>([]);
    const [isLoading, setIsLoading] = useState<boolean>(false);
    const [error, setError] = useState<string | null>(null);
    const [activeView, setActiveView] = useState<ActiveView>('chat');
    const [route, setRoute] = useState<string>(() => (window.location.hash ? window.location.hash.replace('#/', '') : ''));
    
    useEffect(() => {
        const savedState = localStorage.getItem('humanBackupState');
        if (savedState) {
            try {
                const { sourceText, personalityProfile, chatHistory, clonedPersonName } = JSON.parse(savedState);
                setSourceText(sourceText || '');
                setPersonalityProfile(personalityProfile || null);
                setChatHistory(chatHistory || []);
                setClonedPersonName(clonedPersonName || null);
                if (clonedPersonName) {
                    setPersonToCloneInput(clonedPersonName);
                }
            } catch (e) {
                console.error("Failed to parse saved state from localStorage", e);
                localStorage.removeItem('humanBackupState');
            }
        }
    }, []);

    useEffect(() => {
        const onHashChange = () => {
            setRoute(window.location.hash ? window.location.hash.replace('#/', '') : '');
        };
        window.addEventListener('hashchange', onHashChange);
        return () => window.removeEventListener('hashchange', onHashChange);
    }, []);
    
    useEffect(() => {
        const debounceTimer = setTimeout(() => {
            const stateToSave = { sourceText, personalityProfile, chatHistory, clonedPersonName };
            localStorage.setItem('humanBackupState', JSON.stringify(stateToSave));
        }, 1000);
        return () => clearTimeout(debounceTimer);
    }, [sourceText, personalityProfile, chatHistory, clonedPersonName]);


    const handleAnalyze = async () => {
        if (!sourceText || !personToCloneInput.trim()) return;
        setIsLoading(true);
        setError(null);
        try {
            const profile = await analyzePersonality(sourceText, personToCloneInput.trim());
            setPersonalityProfile(profile);
            setClonedPersonName(personToCloneInput.trim());
            setChatHistory([]); // Reset chat when a new personality is created
            setActiveView('chat');
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred.');
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleScrubPii = async () => {
        if (!sourceText) return;
        setIsLoading(true);
        setError(null);
        try {
            const scrubbedText = await scrubPii(sourceText);
            setSourceText(scrubbedText);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'An unknown error occurred during PII scrubbing.');
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleSendMessage = async (message: string) => {
        if (!personalityProfile) return;

        const newUserMessage: ChatMessage = { id: Date.now().toString(), role: 'user', text: message };
        setChatHistory(prev => [...prev, newUserMessage]);
        setIsLoading(true);

        try {
            const geminiHistory = chatHistory.map(msg => ({
                role: msg.role,
                parts: [{ text: msg.text }]
            }));

            const responseText = await getChatResponse(geminiHistory, message, personalityProfile);
            const modelMessage: ChatMessage = { id: (Date.now() + 1).toString(), role: 'model', text: responseText };
            setChatHistory(prev => [...prev, modelMessage]);
        } catch (e) {
            setError(e instanceof Error ? e.message : 'Failed to get response from AI.');
            const errorMessage: ChatMessage = { id: (Date.now() + 1).toString(), role: 'model', text: 'Sorry, I encountered an error. Please try again.' };
            setChatHistory(prev => [...prev, errorMessage]);
            console.error(e);
        } finally {
            setIsLoading(false);
        }
    };

    const handleImport = (data: { sourceText: string; profile: PersonalityProfile; clonedPersonName?: string | null }) => {
        setSourceText(data.sourceText);
        setPersonalityProfile(data.profile);
        const name = data.clonedPersonName || 'Imported Profile';
        setClonedPersonName(name);
        setPersonToCloneInput(name);
        setChatHistory([]); // Reset chat history on import
        alert("Memory imported successfully!");
    };


    return (
        <div className="flex flex-col h-screen bg-gray-900 text-gray-100 font-sans">
            <Header />
            <div className="flex-grow flex flex-col md:flex-row overflow-hidden">
                {/* Left Panel */}
                <aside className="w-full md:w-1/3 xl:w-1/4 border-r border-gray-700 flex flex-col h-full overflow-y-auto">
                    <DataInputPanel 
                        sourceText={sourceText}
                        setSourceText={setSourceText}
                        personToClone={personToCloneInput}
                        setPersonToClone={setPersonToCloneInput}
                        onAnalyze={handleAnalyze}
                        onScrubPii={handleScrubPii}
                        isLoading={isLoading}
                    />
                    <MemoryActions 
                        sourceText={sourceText}
                        profile={personalityProfile}
                        onImport={handleImport}
                        clonedPersonName={clonedPersonName}
                    />
                </aside>
                
                {/* Right Panel */}
                <main className="flex-grow w-full md:w-2/3 xl:w-3/4 flex flex-col">
                    {error && (
                        <div className="bg-red-800 text-white p-3 text-center">
                            Error: {error}
                            <button onClick={() => setError(null)} className="ml-4 font-bold">X</button>
                        </div>
                    )}
                    <div className="border-b border-gray-700">
                        <nav className="flex space-x-1 p-2 bg-gray-800">
                            <button onClick={() => setActiveView('chat')} disabled={!personalityProfile} className={`px-4 py-2 text-sm font-medium rounded-md ${activeView === 'chat' ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700'} disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}>
                                <Icon path={ICONS.chat} className="w-5 h-5" /> Chat
                            </button>
                            <button onClick={() => setActiveView('dashboard')} disabled={!personalityProfile} className={`px-4 py-2 text-sm font-medium rounded-md ${activeView === 'dashboard' ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-700'} disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2`}>
                                <Icon path={ICONS.dashboard} className="w-5 h-5" /> Dashboard
                            </button>
                        </nav>
                    </div>

                    <div className="flex-grow overflow-hidden">
                        {/* Hash routing: '' -> default split view, 'upload' -> UploadPage, 'chat' -> ChatPage */}
                        {route === 'upload' && (
                            <UploadPage
                                sourceText={sourceText}
                                setSourceText={setSourceText}
                                personToClone={personToCloneInput}
                                setPersonToClone={setPersonToCloneInput}
                                onAnalyze={handleAnalyze}
                                onScrubPii={handleScrubPii}
                                isLoading={isLoading}
                                profile={personalityProfile}
                                onImport={handleImport}
                                clonedPersonName={clonedPersonName}
                            />
                        )}

                        {route === 'chat' && (
                            <ChatPage
                                chatHistory={chatHistory}
                                onSendMessage={handleSendMessage}
                                isLoading={isLoading}
                                profile={personalityProfile}
                                clonedPersonName={clonedPersonName}
                            />
                        )}

                        {route === '' && (
                            <>
                                {activeView === 'chat' && personalityProfile && (
                                     <ChatPanel 
                                        chatHistory={chatHistory}
                                        onSendMessage={handleSendMessage}
                                        isLoading={isLoading}
                                        isCloneReady={!!personalityProfile}
                                        clonedPersonName={clonedPersonName}
                                     />
                                )}
                                {activeView === 'dashboard' && (
                                     <DashboardPanel profile={personalityProfile} sourceText={sourceText} isLoading={isLoading && !personalityProfile} />
                                )}
                                {!personalityProfile && (
                                    <div className="flex items-center justify-center h-full text-center text-gray-500 p-8">
                                        <div>
                                            <h2 className="text-2xl font-bold mb-2">Welcome to Human Backup</h2>
                                            <p>Provide your data and click "Analyze & Create" to build your AI personality clone.</p>
                                        </div>
                                    </div>
                                )}
                            </>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
};

export default App;
