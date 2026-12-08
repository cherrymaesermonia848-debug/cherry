"use client";

import { useState } from "react";

export default function ChatbotWidget() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="fixed bottom-4 right-4 z-[900] sm:bottom-5 sm:right-5">
      {isOpen && (
        <iframe
          src="https://lccb-ai-2.vercel.app/chat_bot?email=cherrymaesermonia848@gmail.com"
          width="360"
          height="480"
          className="absolute bottom-16 right-0 h-[min(500px,calc(100dvh-100px))] w-[calc(100vw-32px)] max-w-[calc(100vw-32px)] rounded-xl border-0 shadow-xl sm:h-[480px] sm:w-[360px] sm:max-w-[calc(100vw-40px)]"
          title="Chatbot"
          allow="clipboard-write"
        />
      )}
      <button
        type="button"
        className="ml-auto flex h-12 w-12 items-center justify-center rounded-full bg-sky-700 text-white shadow-lg transition hover:bg-sky-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-700"
        aria-label={isOpen ? "Close chatbot" : "Open chatbot"}
        aria-expanded={isOpen}
        onClick={() => setIsOpen((open) => !open)}
      >
        {isOpen ? (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <path d="m6 6 12 12M18 6 6 18" />
          </svg>
        ) : (
          <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M21 11.5a8.4 8.4 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.4 8.4 0 0 1-3.8-.9L3 21l1.9-5.7a8.4 8.4 0 0 1-.9-3.8A8.5 8.5 0 0 1 8.7 3.9a8.4 8.4 0 0 1 3.8-.9h.5a8.5 8.5 0 0 1 8 8z" />
          </svg>
        )}
      </button>
    </div>
  );
}
