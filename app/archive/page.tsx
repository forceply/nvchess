"use client";

import { useEffect, useContext, useState, useRef, useCallback } from "react";
import TournamentsList from "../../components/TournamentsList";
import TournamentsContext from "../../context/TournamentsContext";
import Spinner from "../../components/shared/Spinner";

interface ArchiveResponse {
  items: any[];
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
}

export default function ArchivePage() {
  const { setCurRound, setPageTitle } = useContext(TournamentsContext);

  const [searchTerm, setSearchTerm] = useState("");
  const [activeQuery, setActiveQuery] = useState("");
  const [page, setPage] = useState(1);
  const [limit] = useState(20);
  const [data, setData] = useState<ArchiveResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error,setError]=useState(false);
  const requestGeneration=useRef(0);
  const [focusFirstIndex, setFocusFirstIndex] = useState<number | null>(null);

  const searchInputRef = useRef<HTMLInputElement>(null);
  const shouldFocusFirstResultRef = useRef(false);

  // Auto-focus search input on initial page mount
  useEffect(() => {
    setPageTitle("Archive");
    setCurRound("");
    if (searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [setCurRound, setPageTitle]);

  const fetchArchive = useCallback(
    async (query: string, pageNum: number, focusFirstOnComplete: boolean = false) => {
      const generation=++requestGeneration.current;
      setLoading(true);setError(false);
      try {
        const url = `/api/broadcasts/archive?search=${encodeURIComponent(
          query
        )}&page=${pageNum}&limit=${limit}`;
        const res = await fetch(url);
        if(!res.ok)throw Error("Archive unavailable");
        const json = await res.json();
        if(generation!==requestGeneration.current)return;
        if(!Array.isArray(json.items))throw Error("Invalid archive response");
        setData(json);

        if (focusFirstOnComplete && json.items && json.items.length > 0) {
          setFocusFirstIndex(Date.now()); // Trigger focus change
        } else {
          setFocusFirstIndex(null);
        }
      } catch (err) {
        if(generation===requestGeneration.current){setError(true);setData(null);}
      } finally {
        if(generation===requestGeneration.current)setLoading(false);
      }
    },
    [limit]
  );

  // Fetch data on initial mount or page change
  useEffect(() => {
    const focusFirst = shouldFocusFirstResultRef.current;
    shouldFocusFirstResultRef.current = false;
    fetchArchive(activeQuery, page, focusFirst);
  }, [activeQuery, page, fetchArchive]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(1);
    shouldFocusFirstResultRef.current = true;
    setActiveQuery(searchTerm.trim());
  };

  const handlePageChange = (newPage: number) => {
    if (data && newPage >= 1 && newPage <= data.totalPages) {
      setPage(newPage);
      shouldFocusFirstResultRef.current = true;
    }
  };

  const itemsWithFocusProp = (data?.items || []).map((item, index) => {
    if (index === 0 && focusFirstIndex !== null) {
      return { ...item, focus: true };
    }
    return item;
  });

  return (
    <div className="flex flex-col gap-6 py-4">
      <h1 className="nv-page-title">Archive</h1>

      {/* Accessible Search Form */}
      <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center">
        <div className="relative flex-grow">
          <label htmlFor="archive-search-input" className="sr-only">
            Search archived tournaments
          </label>
          <input
            id="archive-search-input"
            ref={searchInputRef}
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder="Tournament name"
            className="input input-bordered w-full pr-10 focus:ring-2 focus:ring-primary"
            aria-label="Search archived tournaments"
          />
        </div>
        <button
          type="submit"
          className="btn btn-primary"
          aria-label="Submit tournament search"
        >
          Search
        </button>
      </form>

      {/* Results Header / Status */}
      <div className="flex justify-between items-center text-sm font-medium text-gray-300" role="status" aria-live="polite">
        {data && (
          <p>
            {data.totalCount === 0
              ? "No tournaments found"
              : `Showing ${(data.page - 1) * data.limit + 1}–${Math.min(
                  data.page * data.limit,
                  data.totalCount
                )} of ${data.totalCount} archived tournaments`}
          </p>
        )}
      </div>

      {/* Tournament List */}
      {loading ? (
        <Spinner />
      ) : error ? <div className="nv-empty"><p role="status">Archive unavailable.</p><button onClick={()=>fetchArchive(activeQuery,page)}>Try again</button></div> : (
        <TournamentsList items={itemsWithFocusProp} />
      )}

      {/* Accessible Pagination Controls */}
      {data && data.totalPages > 1 && (
        <nav className="flex justify-center mt-4" aria-label="Archive Pagination">
          <div className="join">
            <button
              className="join-item btn btn-outline"
              disabled={page <= 1 || loading}
              onClick={() => handlePageChange(page - 1)}
              aria-label="Go to previous page"
            >
              « Prev
            </button>
            <span className="join-item btn btn-disabled text-sm">
              Page {data.page} of {data.totalPages}
            </span>
            <button
              className="join-item btn btn-outline"
              disabled={page >= data.totalPages || loading}
              onClick={() => handlePageChange(page + 1)}
              aria-label="Go to next page"
            >
              Next »
            </button>
          </div>
        </nav>
      )}
    </div>
  );
}
