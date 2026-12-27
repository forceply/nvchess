import { useContext } from 'react'
import TournamentsContext from "../context/TournamentsContext";
import { universalSplitPGN } from '../utils/parsePGN'

function UploadPGN() {
    const { setGamesPGN } = useContext(TournamentsContext)
    
    function inputHandler(e) {
        const file = e.target.files[0]
        if (!file) {
            return
        }
        const reader = new FileReader();
        reader.onload = function(e) {
            const contents = e.target.result;
            //console.log(contents)
            try {
                if (typeof contents === 'string') {
                    const games = universalSplitPGN(contents)
                    setGamesPGN(games);
                }
                else console.log('not string')
            }
            catch (e) {
                console.log(e)
                alert('Invalid file uploaded')
            }
        };
        reader.readAsText(file);
    }

  return (
        <div className="form-control">
            <label className="block mb-2 text-sm font-medium text-neutral-content" htmlFor="upload_pgn">Upload PGN</label>
            <input accept=".pgn" onChange={inputHandler} className="file:rounded-full file:bg-neutral file:text-neutral-content block mb-5 w-full text-lg text-neutral-content rounded-lg border border-gray-800 cursor-pointer focus:outline-none" id="upload_pgn"  type="file" />
        </div>
  )
}

export default UploadPGN