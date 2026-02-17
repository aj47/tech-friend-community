"use client";

import { useState } from "react";
import { useQuery, useMutation } from "convex/react";
import { api } from "@/convex/_generated/api";
import type { Id } from "@/convex/_generated/dataModel";
import { MessageSquare, Send, Trash2, Loader2 } from "lucide-react";

interface FeedbackSectionProps {
  projectId: Id<"projects">;
}

function timeAgo(timestamp: number): string {
  const seconds = Math.floor((Date.now() - timestamp) / 1000);
  if (seconds < 60) return "just now";
  const minutes = Math.floor(seconds / 60);
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export function FeedbackSection({ projectId }: FeedbackSectionProps) {
  const [feedbackText, setFeedbackText] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<Id<"feedback"> | null>(null);

  const currentUser = useQuery(api.users.getCurrentUser);
  const feedback = useQuery(api.feedback.getFeedbackForProject, { projectId });
  const submitFeedback = useMutation(api.feedback.submitFeedback);
  const deleteFeedback = useMutation(api.feedback.deleteFeedback);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!feedbackText.trim() || isSubmitting) return;

    setIsSubmitting(true);
    try {
      await submitFeedback({ projectId, text: feedbackText.trim() });
      setFeedbackText("");
    } catch (err) {
      console.error("Failed to submit feedback:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async (feedbackId: Id<"feedback">) => {
    setDeletingId(feedbackId);
    try {
      await deleteFeedback({ feedbackId });
    } catch (err) {
      console.error("Failed to delete feedback:", err);
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-[#111111] border border-[#222222] rounded-lg p-6">
      {/* Header */}
      <h2 className="text-lg font-semibold text-white mb-4 flex items-center">
        <MessageSquare className="w-5 h-5 mr-2 text-[#00FF41]" />
        Feedback ({feedback?.length || 0})
      </h2>

      {/* Input Form or Sign In Prompt */}
      {currentUser ? (
        <form onSubmit={handleSubmit} className="mb-6">
          <div className="flex gap-3">
            <textarea
              value={feedbackText}
              onChange={(e) => setFeedbackText(e.target.value)}
              placeholder="Share your thoughts on this project..."
              rows={2}
              className="flex-1 px-4 py-3 bg-[#111111] border border-[#333333] rounded-lg text-white placeholder-gray-500 focus:outline-none focus:border-[#00FF41] resize-none"
            />
            <button
              type="submit"
              disabled={isSubmitting || !feedbackText.trim()}
              className="px-4 py-3 bg-[#00FF41] text-black font-medium rounded-lg hover:bg-[#00DD35] transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center"
            >
              {isSubmitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <Send className="w-5 h-5" />
              )}
            </button>
          </div>
        </form>
      ) : (
        <div className="mb-6 p-4 bg-[#0A0A0A] rounded-lg text-center">
          <p className="text-gray-400">Sign in to leave feedback</p>
        </div>
      )}

      {/* Feedback List */}
      {feedback && feedback.length > 0 ? (
        <div className="space-y-4">
          {feedback.map((item) => (
            <div
              key={item._id}
              className="bg-[#0A0A0A] rounded-lg p-4"
            >
              <div className="flex items-start justify-between">
                <div className="flex items-start space-x-3 flex-1 min-w-0">
                  {/* Avatar */}
                  {item.user?.image ? (
                    <img
                      src={item.user.image}
                      alt={item.user.name || "User"}
                      className="w-8 h-8 rounded-full flex-shrink-0"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#00FF41]/20 flex items-center justify-center flex-shrink-0">
                      <span className="text-[#00FF41] text-sm font-bold">
                        {(item.user?.name || item.user?.githubUsername || "?")[0].toUpperCase()}
                      </span>
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="text-white font-medium">
                        @{item.user?.githubUsername || "unknown"}
                      </span>
                      <span className="text-gray-500 text-sm">
                        {timeAgo(item.createdAt)}
                      </span>
                    </div>
                    <p className="text-gray-300 break-words">{item.text}</p>
                  </div>
                </div>
                {/* Delete Button - Only for own feedback */}
                {currentUser && item.userId === currentUser._id && (
                  <button
                    onClick={() => handleDelete(item._id)}
                    disabled={deletingId === item._id}
                    className="ml-2 p-2 text-gray-500 hover:text-red-500 transition-colors disabled:opacity-50"
                    title="Delete feedback"
                  >
                    {deletingId === item._id ? (
                      <Loader2 className="w-4 h-4 animate-spin" />
                    ) : (
                      <Trash2 className="w-4 h-4" />
                    )}
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="text-center py-8">
          <p className="text-gray-500">No feedback yet. Be the first to share your thoughts!</p>
        </div>
      )}
    </div>
  );
}

