import { createContext, useContext } from 'react';

export const AppContext = createContext(null);

/**
 * Everything pages need: all rows, the filtered rows for the chosen business,
 * the role, and the actions that change data.
 */
export function useApp() {
  return useContext(AppContext);
}
