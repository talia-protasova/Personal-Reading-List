import { BookSearchError } from '../models/search.model';

export function searchErrorMessage(error: BookSearchError): string {
  switch (error.kind) {
    case 'unexpected':
      return 'We couldn’t complete the search. Please try again.';
    case 'network':
      return 'Couldn’t connect to Open Library. Check your connection and try again.';
    case 'timeout':
      return 'Open Library is taking longer than expected. Please try again.';
    case 'rate-limit':
      return 'Open Library needs a short pause. Try again in a moment; your request will wait if needed.';
    case 'server':
      return 'Open Library is temporarily unavailable. Please try again shortly.';
    case 'invalid-response':
      return 'Open Library returned information we couldn’t use. Please try again or choose another book.';
    case 'invalid-query':
      return 'Enter a title, author or valid ISBN.';
    case 'http':
      return 'Open Library couldn’t complete this request. Try again or change your search.';
  }
}
