import { useEffect, useState } from "react";
import axios from "../../config/axios";
import { useParams,useNavigate } from "react-router-dom";
import fileUrl from '../../utils/fileUrl';



export default function AuctionResCalculation() {
  const { id } = useParams();
  const [auction, setAuction] = useState({});
  const [finalBid, setFinalBid] = useState(null);
  const [bidderName, setBidderName] = useState(""); 
  const [error, setError] = useState(null); 
  const navigate = useNavigate();


  useEffect(() => {
    const fetchAuction = async () => {
      try {
        const response = await axios.get(`/api/auction/get/${id}`);
        setAuction(response.data);

        // Already finalized: show the stored result.
        if (response.data.finalBid > 0) {
          setFinalBid({ bid: response.data.finalBid });
          setBidderName(response.data.bidderName);
        }
      } catch (err) {
        console.log(err);
        setError("Failed to fetch auction details. Please try again.");
      }
    };
    fetchAuction();
  }, [id]);

  const formatDate = (dateString) => {
    const options = { year: "numeric", month: "long", day: "numeric" };
    return new Date(dateString).toLocaleDateString(undefined, options);
  };

  // The server picks the highest bid, saves the result and emails the winner.
  const handleClick = async () => {
    try {
      setError(null);
      const response = await axios.put(`/api/auction/final-bid/${id}`);
      setFinalBid(response.data.winningBid);
      setBidderName(response.data.auction.bidderName);
      navigate('/all-auctions');
    } catch (err) {
      console.log(err);
      const data = err.response?.data;
      setError(data?.message || data?.error || "Error calculating the results. Please try again.");
    }
  };

  return (
    <div className="container my-5">
      <hr />
      {error && <p className="text-danger">{error}</p>} {/* Display error message */}
      
      <div className="card mb-4">
        <div className="card-body">
          {auction.file && (
            <img
              src={fileUrl(auction.file)}
              alt={auction.title}
              className="img-fluid mb-3"
              style={{ maxHeight: "400px", objectFit: "cover" }} // Increased image size
            />
          )}
          <h2 className="card-title display-4">{auction.title}</h2> {/* Increased title size */}
          <p className="lead"><strong>Description:</strong> {auction.description}</p> {/* Increased description size */}
          <p className="lead"><strong>Category:</strong> {auction.category}</p>
          <p className="lead"><strong>Start Date:</strong> {formatDate(auction.startDate)}</p>
          <p className="lead"><strong>End Date:</strong> {formatDate(auction.endDate)}</p>
          <p className="lead"><strong>Starting Bid:</strong> ₹{auction.startBid}</p>
        </div>
      </div>

      {/* Conditionally render the button or results */}
      {finalBid && bidderName ? (
        <div className="alert alert-success">
          <h3 className="display-5">Highest Bid</h3> {/* Increased header size */}
          <p className="lead"><strong>Bid Amount:</strong> ₹{finalBid.bid}</p> {/* Render specific properties */}
          <p className="lead"><strong>Bidder Name:</strong> {bidderName}</p> {/* Render the bidder's name */}
          {finalBid.paid !== undefined && (
            <p className="lead"><strong>Paid Status:</strong> {finalBid.paid ? "Yes" : "No"}</p>
          )}
        </div>
      ) : (
        <div className="text-center">
          <button onClick={handleClick} className="btn btn-primary btn-lg btn-block">Calculate Results</button> {/* Full-width button */}
        </div>
      )}
    </div>
  );
}
