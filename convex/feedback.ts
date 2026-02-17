import { v } from "convex/values";
import { mutation, query } from "./_generated/server";
import { auth } from "./auth";

// Tier thresholds (same as contributions.ts)
const TIER_THRESHOLDS = {
  builder: 0,
  contributor: 100,
  core: 500,
  architect: 1000,
};

/**
 * Calculate user tier based on points
 */
function calculateTier(points: number): "builder" | "contributor" | "core" | "architect" {
  if (points >= TIER_THRESHOLDS.architect) return "architect";
  if (points >= TIER_THRESHOLDS.core) return "core";
  if (points >= TIER_THRESHOLDS.contributor) return "contributor";
  return "builder";
}

/**
 * Submit feedback on a project
 */
export const submitFeedback = mutation({
  args: {
    projectId: v.id("projects"),
    text: v.string(),
  },
  handler: async (ctx, args) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    // Check if project exists
    const project = await ctx.db.get(args.projectId);
    if (!project) {
      throw new Error("Project not found");
    }

    // Insert feedback
    const feedbackId = await ctx.db.insert("feedback", {
      projectId: args.projectId,
      userId,
      text: args.text,
      createdAt: Date.now(),
    });

    // Create contribution record (auto-verified, 5 points)
    await ctx.db.insert("contributions", {
      contributorId: userId,
      projectId: args.projectId,
      type: "feedback_given",
      githubUrl: "",
      pointsAwarded: 5,
      status: "verified",
      createdAt: Date.now(),
      verifiedAt: Date.now(),
    });

    // Update user's points and tier
    const user = await ctx.db.get(userId);
    if (user) {
      const newPoints = (user.totalPoints || 0) + 5;
      const newTier = calculateTier(newPoints);
      await ctx.db.patch(userId, {
        totalPoints: newPoints,
        tier: newTier,
      });
    }

    // Send notification to project owner (only if not self)
    if (project.ownerId !== userId) {
      await ctx.db.insert("notifications", {
        userId: project.ownerId,
        type: "feedback_received",
        title: "New Feedback",
        message: `Someone left feedback on your project "${project.title}"`,
        relatedProjectId: args.projectId,
        isRead: false,
        createdAt: Date.now(),
      });
    }

    return feedbackId;
  },
});

/**
 * Get feedback for a project
 */
export const getFeedbackForProject = query({
  args: {
    projectId: v.id("projects"),
  },
  handler: async (ctx, args) => {
    const feedback = await ctx.db
      .query("feedback")
      .withIndex("by_project", (q) => q.eq("projectId", args.projectId))
      .order("desc")
      .collect();

    // Fetch user info for each feedback
    const feedbackWithUsers = await Promise.all(
      feedback.map(async (f) => {
        const user = await ctx.db.get(f.userId);
        return {
          ...f,
          user: user
            ? {
                _id: user._id,
                name: user.name,
                githubUsername: user.githubUsername,
                image: user.image,
              }
            : null,
        };
      })
    );

    return feedbackWithUsers;
  },
});

/**
 * Delete feedback (author only)
 */
export const deleteFeedback = mutation({
  args: {
    feedbackId: v.id("feedback"),
  },
  handler: async (ctx, args) => {
    const userId = await auth.getUserId(ctx);
    if (!userId) {
      throw new Error("Not authenticated");
    }

    const feedback = await ctx.db.get(args.feedbackId);
    if (!feedback) {
      throw new Error("Feedback not found");
    }

    // Only the author can delete
    if (feedback.userId !== userId) {
      throw new Error("Not authorized to delete this feedback");
    }

    await ctx.db.delete(args.feedbackId);

    return { success: true };
  },
});

