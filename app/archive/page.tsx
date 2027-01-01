"use client";

import { useEffect, useContext, useState, useRef, useCallback } from "react";
import BrowseSearch from "../../components/BrowseSearch";
import TournamentsList from "../../components/TournamentsList";
import TournamentsContext from "../../context/TournamentsContext";
import Spinner from "../../components/shared/Spinner";

interface ArchiveResponse {
  items: any[];
  page: number;
  limit: number;
  totalCount: number;
  totalPages: number;
  coverage?: {lichess:string;chesscom:string;chesscomScope:string};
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

  const shouldFocusFirstResultRef = useRef(false);

  // Browse first; search is opt-in.
  useEffect(() => {
    setPageTitle("Archive");
    setCurRound("");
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

  const commitSearch=useCallback((query:string)=>{
    // Only a changed committed query resets pagination and triggers a fetch.
    // Keep input focus while the bounded server search updates the results.
    if(query===activeQuery)return;
    setPage(1);
    setActiveQuery(query);
  },[activeQuery]);

  useEffect(()=>{
    const query=searchTerm.trim();
    if(query===activeQuery)return;
    const timer=setTimeout(()=>commitSearch(query),350);
    return()=>clearTimeout(timer);
  },[searchTerm,activeQuery,commitSearch]);

  const handleSearchSubmit=(e:React.FormEvent)=>{
    e.preventDefault();
    commitSearch(searchTerm.trim());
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
    <div className="nv-event-hub">
      <BrowseSearch title="Archive" label="Search archived tournaments" value={searchTerm} onChange={setSearchTerm} onSubmit={handleSearchSubmit}/>

      {/* Results Header / Status */}
      <div className="nv-page-caption" role="status" aria-live="polite">
        {data && (
          <>
          <p>
            {data.totalCount === 0
              ? "No tournaments found"
              : `Showing ${(data.page - 1) * data.limit + 1}–${Math.min(
                  data.page * data.limit,
                  data.totalCount
                )} of ${data.totalCount} archived tournaments`}
          </p>
          </>
        )}
      </div>

      {/* Tournament List */}
      {loading ? (
        <Spinner />
      ) : error ? <div className="nv-empty"><p role="status">Archive unavailable.</p><button onClick={()=>fetchArchive(activeQuery,page)}>Try again</button></div> : (
        <TournamentsList items={itemsWithFocusProp} independent />
      )}

      {/* Accessible Pagination Controls */}
      {data && data.totalPages > 1 && (
        <nav className="nv-pagination" aria-label="Archive Pagination">
          <div className="nv-pagination">
            <button
              className=""
              disabled={page <= 1 || loading}
              onClick={() => handlePageChange(page - 1)}
              aria-label="Go to previous page"
            >
              « Prev
            </button>
            <span className="">
              Page {data.page} of {data.totalPages}
            </span>
            <button
              className=""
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
