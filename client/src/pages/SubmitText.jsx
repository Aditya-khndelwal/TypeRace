import React, { useState } from 'react';
import { extractErrorMessage, submitText } from '../api/client.js';

const MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];
const DIFFICULTIES = ['EASY', 'MEDIUM', 'HARD'];

export default function SubmitText() {
  const [mode, setMode] = useState('QUOTE');
  const [difficulty, setDifficulty] = useState('MEDIUM');
  const [source, setSource] = useState('');
  const [body, setBody] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const normalizedBody = body.normalize('NFC').replace(/\s+/g, ' ').trim();
  const charCount = normalizedBody.length;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    if (charCount < 80 || charCount > 400) {
      setError('Text must be between 80 and 400 characters.');
      return;
    }
    if (!/^[\x20-\x7E]+$/.test(normalizedBody)) {
      setError('Use standard keyboard characters in the paragraph.');
      return;
    }
    setLoading(true);
    try {
      await submitText({
        mode,
        difficulty,
        source: source.trim() || 'Community',
        body: normalizedBody,
      });
      setSuccess('Text submitted! It is now PENDING admin approval.');
      setBody('');
      setSource('');
    } catch (err) {
      setError(extractErrorMessage(err, 'Failed to submit text'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto py-4">
      <div className="rounded-xl bg-surface border border-pending/20 p-6 space-y-5">
        <div>
          <h1 className="text-2xl font-bold text-accent">Submit a Race Text</h1>
          <p className="text-xs text-pending mt-1">
            80–400 characters, standard keyboard characters only. Submitted texts enter PENDING review.
          </p>
        </div>

        {error && (
          <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
            {error}
          </div>
        )}
        {success && (
          <div role="status" className="rounded-lg border border-accent/50 bg-accent/10 px-3 py-2 text-sm text-accent">
            {success}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="sub-mode" className="block text-xs uppercase text-pending mb-1">
                Mode
              </label>
              <select
                id="sub-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct"
              >
                {MODES.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sub-diff" className="block text-xs uppercase text-pending mb-1">
                Difficulty
              </label>
              <select
                id="sub-diff"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct"
              >
                {DIFFICULTIES.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="sub-source" className="block text-xs uppercase text-pending mb-1">
                Source / Attribution
              </label>
              <input
                id="sub-source"
                maxLength={100}
                type="text"
                value={source}
                onChange={(e) => setSource(e.target.value)}
                placeholder="Original / Public Domain"
                className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm text-correct"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between text-xs text-pending mb-1">
              <label htmlFor="sub-body" className="uppercase">
                Paragraph Text
              </label>
              <span className={charCount < 80 || charCount > 400 ? 'text-error' : 'text-accent'}>
                {charCount} / 400 chars
              </span>
            </div>
            <textarea
              id="sub-body"
              rows={5}
              aria-invalid={Boolean(error)}
              value={body}
              onChange={(e) => setBody(e.target.value)}
              placeholder="Write 80 to 400 characters of clean typing practice text..."
              className="w-full rounded-lg bg-background border border-pending/30 px-3 py-2 text-sm font-mono text-correct focus:outline-none focus:border-accent"
            />
          </div>

          {normalizedBody && (
            <section aria-label="Text preview" className="rounded-lg bg-background p-3">
              <h2 className="mb-2 text-sm font-semibold">Preview</h2>
              <p className="break-words font-mono text-sm text-correct/75">{normalizedBody}</p>
            </section>
          )}

          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-accent px-5 py-2.5 text-sm font-bold text-background hover:opacity-90 disabled:opacity-50 transition"
          >
            {loading ? 'Submitting...' : 'Submit Text'}
          </button>
        </form>
      </div>
    </div>
  );
}
