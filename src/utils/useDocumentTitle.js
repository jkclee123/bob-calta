import { useEffect } from 'react';

export const useDocumentTitle = (title, enabled = true) => {
  useEffect(() => {
    if (enabled) {
      document.title = title ? `${title} - Bob's Calta` : "Bob's Calta";
    }
  }, [title, enabled]);
};
