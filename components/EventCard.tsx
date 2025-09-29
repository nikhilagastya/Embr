import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

export interface EventDetails {
  title: string;
  date: string; // ISO date string
  startTime: string; // ISO datetime string
  endTime?: string; // ISO datetime string
  location?: string;
  attendees?: Array<{
    email: string;
    displayName?: string;
    responseStatus?: 'accepted' | 'declined' | 'tentative' | 'needsAction';
  }>;
  description?: string;
}

interface EventCardProps {
  event: EventDetails;
  showAttendees?: boolean;
  compact?: boolean;
}

export const EventCard: React.FC<EventCardProps> = ({
  event,
  showAttendees = true,
  compact = false,
}) => {
  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatTime = (timeStr: string) => {
    const time = new Date(timeStr);
    return time.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
    });
  };

  const getTimeRange = () => {
    if (!event.endTime) {
      return formatTime(event.startTime);
    }
    return `${formatTime(event.startTime)} - ${formatTime(event.endTime)}`;
  };

  const getAttendeeStatusIcon = (status?: string) => {
    switch (status) {
      case 'accepted':
        return '✅';
      case 'declined':
        return '❌';
      case 'tentative':
        return '❓';
      case 'needsAction':
      default:
        return '⏳';
    }
  };

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      {/* Event Title */}
      <Text style={styles.title} numberOfLines={compact ? 1 : 2}>
        {event.title}
      </Text>

      {/* Date and Time */}
      <View style={styles.dateTimeContainer}>
        <Text style={styles.dateIcon}>📅</Text>
        <View style={styles.dateTimeInfo}>
          <Text style={styles.date}>{formatDate(event.date)}</Text>
          <Text style={styles.time}>{getTimeRange()}</Text>
        </View>
      </View>

      {/* Location */}
      {event.location && (
        <View style={styles.locationContainer}>
          <Text style={styles.locationIcon}>📍</Text>
          <Text style={styles.location} numberOfLines={compact ? 1 : 2}>
            {event.location}
          </Text>
        </View>
      )}

      {/* Description */}
      {event.description && !compact && (
        <View style={styles.descriptionContainer}>
          <Text style={styles.description} numberOfLines={3}>
            {event.description}
          </Text>
        </View>
      )}

      {/* Attendees */}
      {showAttendees && event.attendees && event.attendees.length > 0 && (
        <View style={styles.attendeesContainer}>
          <Text style={styles.attendeesLabel}>
            👥 Attendees ({event.attendees.length})
          </Text>
          <View style={styles.attendeesList}>
            {event.attendees.slice(0, compact ? 3 : 5).map((attendee, index) => (
              <View key={`${attendee.email}-${index}`} style={styles.attendeeItem}>
                <Text style={styles.attendeeStatus}>
                  {getAttendeeStatusIcon(attendee.responseStatus)}
                </Text>
                <Text style={styles.attendeeName} numberOfLines={1}>
                  {attendee.displayName || attendee.email.split('@')[0]}
                </Text>
                <Text style={styles.attendeeEmail} numberOfLines={1}>
                  {attendee.email}
                </Text>
              </View>
            ))}
            {event.attendees.length > (compact ? 3 : 5) && (
              <Text style={styles.moreAttendees}>
                +{event.attendees.length - (compact ? 3 : 5)} more
              </Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  card: {
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 16,
    marginVertical: 8,
    borderWidth: 1,
    borderColor: '#e5e7eb',
    shadowColor: '#000',
    shadowOffset: {
      width: 0,
      height: 2,
    },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  cardCompact: {
    padding: 12,
    marginVertical: 4,
  },
  title: {
    fontSize: 18,
    fontWeight: '700',
    color: '#111827',
    marginBottom: 12,
    lineHeight: 24,
  },
  dateTimeContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  dateIcon: {
    fontSize: 16,
    marginRight: 8,
    marginTop: 2,
  },
  dateTimeInfo: {
    flex: 1,
  },
  date: {
    fontSize: 15,
    fontWeight: '600',
    color: '#374151',
    lineHeight: 20,
  },
  time: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 18,
    marginTop: 2,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    marginBottom: 8,
  },
  locationIcon: {
    fontSize: 16,
    marginRight: 8,
    marginTop: 2,
  },
  location: {
    flex: 1,
    fontSize: 14,
    color: '#374151',
    lineHeight: 18,
  },
  descriptionContainer: {
    marginTop: 8,
    marginBottom: 8,
  },
  description: {
    fontSize: 14,
    color: '#6b7280',
    lineHeight: 20,
  },
  attendeesContainer: {
    marginTop: 12,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#f3f4f6',
  },
  attendeesLabel: {
    fontSize: 14,
    fontWeight: '600',
    color: '#374151',
    marginBottom: 8,
  },
  attendeesList: {
    gap: 6,
  },
  attendeeItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  attendeeStatus: {
    fontSize: 12,
  },
  attendeeName: {
    fontSize: 13,
    fontWeight: '500',
    color: '#374151',
    minWidth: 80,
    maxWidth: 120,
  },
  attendeeEmail: {
    fontSize: 12,
    color: '#6b7280',
    flex: 1,
  },
  moreAttendees: {
    fontSize: 12,
    color: '#6b7280',
    fontStyle: 'italic',
    marginTop: 4,
  },
});

export default EventCard;