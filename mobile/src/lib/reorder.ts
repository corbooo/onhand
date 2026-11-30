export function reorderSubset<T extends { id: string }>(
  items: T[],
  orderedIds: string[],
  matches: (item: T) => boolean = () => true,
): T[] {
  const matchingItems = new Map(items.filter(matches).map((item) => [item.id, item]));

  if (
    orderedIds.length !== matchingItems.size ||
    new Set(orderedIds).size !== orderedIds.length ||
    orderedIds.some((id) => !matchingItems.has(id))
  ) {
    throw new Error("Collection has changed. Refresh and try again.");
  }

  const orderedItems = orderedIds.map((id) => matchingItems.get(id)!);

  let index = 0;

  return items.map((item) => (matches(item) ? orderedItems[index++] : item));
}
