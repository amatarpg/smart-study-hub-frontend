export const QUESTIONS_PAGE_LIMIT = 50;

export function questionsQuery(groupId: string, status?: string): string {
  const params = new URLSearchParams({ group_id: groupId, limit: String(QUESTIONS_PAGE_LIMIT) });
  if (status && status !== "all") params.set("status", status);
  return `questions?${params.toString()}`;
}
