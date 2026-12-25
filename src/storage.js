// What the browser keeps for the game, as JSON: for good, or for this tab only. Private windows and files on a disk may refuse it, then
// there is nothing to read and nothing gets written, and the game runs without.
const box = where => ({
  /** null if there is nothing, or nothing that could be read */
  read(key) {
    try {
      return JSON.parse(where().getItem(key));
    } catch {
      return null;
    }
  },
  /** null takes it away */
  write(key, value) {
    try {
      if (value === null) where().removeItem(key);
      else where().setItem(key, JSON.stringify(value));
    } catch {
      // see above
    }
  }
});
// even looking at them may be refused, so that happens inside
export const kept = box(() => localStorage),
  tab = box(() => sessionStorage);
