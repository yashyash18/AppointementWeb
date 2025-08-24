import { useState, useEffect } from 'react';
import { api } from '../utils/api';
function PatientDashboard() {
  const [slots, setSlots] = useState([]);
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  
  useEffect(() => {
    fetchSlots();
    fetchBookings();
  }, []);
  
  const fetchSlots = async () => {
    try {
      const today = new Date();
      const sevenDaysLater = new Date();
      sevenDaysLater.setDate(today.getDate() + 7);
      
      const from = today.toISOString().split('T')[0];
      const to = sevenDaysLater.toISOString().split('T')[0];
      
      const response = await axios.get(`${API_BASE}/api/slots?from=${from}&to=${to}`);
      setSlots(response.data);
    } catch (error) {
      console.error('Error fetching slots:', error);
    }
  };
  
  const fetchBookings = async () => {
    try {
      const response = await axios.get(`${API_BASE}/api/my-bookings`);
      setBookings(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Error fetching bookings:', error);
      setLoading(false);
    }
  };
  
  const bookSlot = async (slotId) => {
    try {
      await axios.post(`${API_BASE}/api/book`, { slotId });
      alert('Appointment booked successfully!');
      fetchSlots();
      fetchBookings();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to book appointment');
    }
  };
  
  const cancelBooking = async (bookingId) => {
    if (!window.confirm('Are you sure you want to cancel this appointment?')) {
      return;
    }
    
    try {
      await axios.delete(`${API_BASE}/api/bookings/${bookingId}`);
      alert('Appointment cancelled successfully!');
      fetchSlots();
      fetchBookings();
    } catch (error) {
      alert(error.response?.data?.error || 'Failed to cancel appointment');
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
      <h2>Available Appointments</h2>
      <div className="grid grid-cols-3">
        {slots.map(slot => (
          <div key={slot.id} className="card">
            <h3>{formatDate(slot.startAt)}</h3>
            <p>{formatTime(slot.startAt)} - {formatTime(slot.endAt)}</p>
            <button 
              className="btn btn-primary"
              onClick={() => bookSlot(slot.id)}
            >
              Book Appointment
            </button>
          </div>
        ))}
      </div>
      
      <h2>My Appointments</h2>
      {bookings.length === 0 ? (
        <p>You don't have any appointments yet.</p>
      ) : (
        bookings.map(booking => (
          <div key={booking.id} className="card">
            <h3>{formatDate(booking.slot.startAt)}</h3>
            <p>{formatTime(booking.slot.startAt)} - {formatTime(booking.slot.endAt)}</p>
            <p className="text-sm text-gray-600">
              Booked on {new Date(booking.createdAt).toLocaleDateString()}
            </p>
            <button 
              className="btn btn-secondary"
              onClick={() => cancelBooking(booking.id)}
              style={{marginTop: '10px', backgroundColor: '#dc2626'}}
            >
              Cancel Appointment
            </button>
          </div>
        ))
      )}
    </div>
  );
}