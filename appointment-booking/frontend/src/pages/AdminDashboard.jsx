import { useState, useEffect } from 'react';
import { api } from '../utils/api';

function AdminDashboard() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetchAllBookings();
  }, []);
  
  const fetchAllBookings = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/all-bookings`);
      setBookings(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      setLoading(false);
    }
  };
  
  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
  };
  
  const formatTime = (dateString) => {
    return new Date(dateString).toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit'
    });
  };
  
  if (loading) {
    return <div>Loading...</div>;
  }
  
  return (
    <div>
      <h2>All Appointments</h2>
      {bookings.length === 0 ? (
        <p>No appointments have been booked yet.</p>
      ) : (
        bookings.map(booking => (
          <div key={booking.id} className="card">
            <h3>Patient: {booking.user.name}</h3>
            <p>Email: {booking.user.email}</p>
            <p>Role: {booking.user.role}</p>
            <p>Date: {formatDate(booking.slot.startAt)}</p>
            <p>Time: {formatTime(booking.slot.startAt)} - {formatTime(booking.slot.endAt)}</p>
            <p className="text-sm text-gray-600">
              Booked on {new Date(booking.createdAt).toLocaleDateString()}
            </p>
          </div>
        ))
      )}
    </div>
  );
}