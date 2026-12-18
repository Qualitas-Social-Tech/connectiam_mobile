import { format, parseISO } from 'date-fns';

export const getStatusColor = (status) => {
  const colors = {
    'Accepted': 'bg-green-500',
    'Pending': 'bg-yellow-500',
    'Prescribed': 'bg-yellow-500',
    'Recommended': 'bg-yellow-500',
    'Rejected': 'bg-red-500',
    'Assisted': 'bg-blue-400',
    'Unregistered': 'bg-gray-500'
  };
  
  return colors[status] || 'bg-gray-500';
};

export const formatEventTime = (dateString) => {
  return format(parseISO(dateString), 'HH:mm');
};