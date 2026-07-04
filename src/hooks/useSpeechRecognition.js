import { useState, useEffect, useRef, useCallback } from 'react';

const SpeechRecognitionAPI =
  typeof window !== 'undefined'
    ? window.SpeechRecognition || window.webkitSpeechRecognition
    : null;

export default function useSpeechRecognition({
  onResult,
  onEnd,
  language = 'en-US',
  continuous = true,
} = {}) {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [error, setError] = useState(null);

  const recognitionRef = useRef(null);
  const manualStopRef = useRef(false);
  const onResultRef = useRef(onResult);
  const onEndRef = useRef(onEnd);

  // Keep callback refs fresh without re-creating recognition
  useEffect(() => {
    onResultRef.current = onResult;
  }, [onResult]);

  useEffect(() => {
    onEndRef.current = onEnd;
  }, [onEnd]);

  const isSupported = !!SpeechRecognitionAPI;

  // Initialize recognition instance once
  useEffect(() => {
    if (!SpeechRecognitionAPI) return;

    const recognition = new SpeechRecognitionAPI();
    recognition.continuous = continuous;
    recognition.interimResults = true;
    recognition.lang = language;
    recognition.maxAlternatives = 1;

    recognition.onresult = (event) => {
      let finalText = '';
      let interimText = '';
      let lastConfidence = 0;

      // CRITICAL: start from event.resultIndex, NOT 0
      // Starting from 0 re-processes all previous final results, causing duplication
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const text = result[0].transcript;

        if (result.isFinal) {
          finalText += text;
          lastConfidence = result[0].confidence;
        } else {
          interimText += text;
        }
      }

      if (finalText) {
        setTranscript((prev) => prev + finalText);
        setConfidence(lastConfidence);
        if (onResultRef.current) {
          onResultRef.current(finalText, lastConfidence);
        }
      }

      setInterimTranscript(interimText);
    };

    recognition.onerror = (event) => {
      // 'no-speech' and 'aborted' are non-fatal; don't surface them as errors
      if (event.error === 'no-speech' || event.error === 'aborted') return;

      setError(event.error);
      // Fatal errors should stop listening
      if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
        manualStopRef.current = true;
        setIsListening(false);
      }
    };

    recognition.onend = () => {
      // Auto-restart if not manually stopped
      if (!manualStopRef.current && isListening) {
        try {
          recognition.start();
          return;
        } catch {
          // Already running or can't restart
        }
      }

      setIsListening(false);
      setInterimTranscript('');
      if (onEndRef.current) {
        onEndRef.current();
      }
    };

    recognitionRef.current = recognition;

    return () => {
      manualStopRef.current = true;
      try {
        recognition.stop();
      } catch {
        // Already stopped
      }
      recognitionRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [language, continuous]);

  // Keep isListening accessible inside the onend handler via a ref bridge
  const isListeningRef = useRef(isListening);
  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  // Patch onend to read current isListening state
  useEffect(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    recognition.onend = () => {
      if (!manualStopRef.current && isListeningRef.current) {
        try {
          recognition.start();
          return;
        } catch {
          // ignore
        }
      }
      setIsListening(false);
      setInterimTranscript('');
      if (onEndRef.current) onEndRef.current();
    };
  }, []);

  const start = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    setError(null);
    manualStopRef.current = false;

    try {
      recognition.start();
      setIsListening(true);
    } catch (err) {
      // May already be running — stop and restart
      try {
        recognition.stop();
      } catch {
        // ignore
      }
      setTimeout(() => {
        try {
          recognition.start();
          setIsListening(true);
        } catch {
          setError('failed-to-start');
        }
      }, 100);
    }
  }, []);

  const stop = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    manualStopRef.current = true;
    try {
      recognition.stop();
    } catch {
      // Already stopped
    }
    setIsListening(false);
    setInterimTranscript('');
  }, []);

  const pause = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    manualStopRef.current = true;
    try {
      recognition.stop();
    } catch {
      // ignore
    }
    // Keep isListening false but don't clear transcript
    setIsListening(false);
  }, []);

  const resume = useCallback(() => {
    const recognition = recognitionRef.current;
    if (!recognition) return;

    setError(null);
    manualStopRef.current = false;

    try {
      recognition.start();
      setIsListening(true);
    } catch {
      setTimeout(() => {
        try {
          recognition.start();
          setIsListening(true);
        } catch {
          setError('failed-to-resume');
        }
      }, 100);
    }
  }, []);

  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
  }, []);

  return {
    isListening,
    start,
    stop,
    pause,
    resume,
    resetTranscript,
    transcript,
    interimTranscript,
    confidence,
    error,
    isSupported,
  };
}
