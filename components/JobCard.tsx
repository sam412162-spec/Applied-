import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { Job, JOB_TYPE_COLORS, PLATFORM_COLORS, PLATFORM_ICONS } from '../data/jobs';
import { useSaved } from '../context/SavedContext';
import { colors, font } from '../theme';

const FALLBACK_COLOR = colors.muted;

interface Props {
  job: Job;
  /** 0-100 overlap between the signed-in user's skills and this job's requirements, when a CV/skills exist. */
  matchScore?: number;
}

const matchColor = (score: number) => (score >= 70 ? colors.successText : score >= 40 ? '#B45309' : colors.muted);

export default function JobCard({ job, matchScore }: Props) {
  const { isSaved, isApplied, toggleSaved, applyToJob } = useSaved();
  const color = PLATFORM_COLORS[job.platform] ?? FALLBACK_COLOR;
  const icon = (PLATFORM_ICONS[job.platform] ?? 'briefcase') as any;
  const typeColor = JOB_TYPE_COLORS[job.jobType] ?? FALLBACK_COLOR;
  const saved = isSaved(job.id);
  const applied = isApplied(job.id);

  return (
    <View style={styles.card}>
      {/* Top row: platform badge + save button */}
      <View style={styles.topRow}>
        <View style={[styles.platformBadge, { backgroundColor: color + '18' }]}>
          <Ionicons name={icon} size={13} color={color} />
          <Text style={[styles.platformText, { color }]}>{job.platform}</Text>
        </View>
        <View style={styles.topRight}>
          {matchScore != null && (
            <View style={[styles.matchBadge, { backgroundColor: matchColor(matchScore) + '18' }]} accessibilityLabel={`${matchScore} percent match with your CV`}>
              <Text style={[styles.matchText, { color: matchColor(matchScore) }]}>{matchScore}% match</Text>
            </View>
          )}
          {!!job.postedAt && <Text style={styles.postedAt}>{job.postedAt}</Text>}
          <TouchableOpacity
            onPress={() => toggleSaved(job.id)}
            hitSlop={12}
            accessibilityRole="button"
            accessibilityLabel={saved ? `Remove ${job.title} from saved` : `Save ${job.title}`}
            accessibilityState={{ selected: saved }}
          >
            <Ionicons
              name={saved ? 'bookmark' : 'bookmark-outline'}
              size={22}
              color={saved ? colors.primary : colors.placeholder}
            />
          </TouchableOpacity>
        </View>
      </View>

      {/* Company logo + title */}
      <View style={styles.bodyRow}>
        <View style={styles.logoCircle} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Text style={styles.logoEmoji}>{job.logo}</Text>
        </View>
        <View style={styles.titleBlock}>
          <Text style={styles.title} numberOfLines={2}>{job.title}</Text>
          <Text style={styles.company}>{job.company} · {job.location}</Text>
        </View>
      </View>

      {/* Job type + level badges */}
      <View style={styles.badgeRow}>
        <View style={[styles.typeBadge, { backgroundColor: typeColor + '18' }]}>
          <Text style={[styles.typeText, { color: typeColor }]}>{job.jobType}</Text>
        </View>
        <View style={styles.levelBadge}>
          <Text style={styles.levelText}>{job.experienceLevel}</Text>
        </View>
        {job.remote && (
          <View style={styles.remoteBadge}>
            <Ionicons name="wifi-outline" size={11} color={colors.successText} />
            <Text style={styles.remoteText}>Remote</Text>
          </View>
        )}
      </View>

      {/* Description */}
      <Text style={styles.description} numberOfLines={2}>{job.description}</Text>

      {/* Salary */}
      {!!job.salary && (
        <View style={styles.salaryRow}>
          <Ionicons name="cash-outline" size={13} color={colors.muted} />
          <Text style={styles.salary}>{job.salary}</Text>
        </View>
      )}

      {/* Tags */}
      <View style={styles.tagsRow}>
        {job.tags.slice(0, 3).map(tag => (
          <View key={tag} style={[styles.tag, { borderColor: color + '40' }]}>
            <Text style={[styles.tagText, { color }]}>{tag}</Text>
          </View>
        ))}
      </View>

      {/* Apply button: opens the listing. Marked applied once the link opens. */}
      <TouchableOpacity
        style={[styles.applyBtn, applied && styles.applyBtnDone]}
        onPress={() => applyToJob(job.id, job.url)}
        activeOpacity={0.8}
        accessibilityRole="link"
        accessibilityLabel={applied ? `Applied to ${job.title}. Open listing again` : `Apply for ${job.title}. Opens the listing`}
      >
        <Ionicons name={applied ? 'checkmark-circle' : 'send'} size={15} color="#fff" />
        <Text style={styles.applyText}>{applied ? 'Applied' : 'Apply Now'}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.surface,
    borderRadius: 18,
    padding: 16,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: colors.border,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  platformBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 20,
  },
  platformText: {
    fontSize: 12,
    fontFamily: font.w600,
  },
  topRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  postedAt: {
    fontSize: 12, fontFamily: font.w400,
    color: colors.placeholder,
  },
  matchBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  matchText: {
    fontSize: 11,
    fontFamily: font.w700,
  },
  bodyRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 10,
  },
  logoCircle: {
    width: 46,
    height: 46,
    borderRadius: 12,
    backgroundColor: colors.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoEmoji: {
    fontSize: 22, fontFamily: font.w400,
  },
  titleBlock: {
    flex: 1,
    justifyContent: 'center',
  },
  title: {
    fontSize: 15,
    fontFamily: font.w700,
    color: colors.text,
    marginBottom: 3,
  },
  company: {
    fontSize: 13, fontFamily: font.w400,
    color: colors.muted,
  },
  badgeRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  typeBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  typeText: {
    fontSize: 11,
    fontFamily: font.w600,
  },
  levelBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: colors.bg,
  },
  levelText: {
    fontSize: 11,
    fontFamily: font.w600,
    color: colors.muted,
  },
  remoteBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
    backgroundColor: colors.successBg,
  },
  remoteText: {
    fontSize: 11,
    fontFamily: font.w600,
    color: colors.successText,
  },
  description: {
    fontSize: 13, fontFamily: font.w400,
    color: colors.muted,
    lineHeight: 19,
    marginBottom: 10,
  },
  salaryRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    marginBottom: 10,
  },
  salary: {
    fontSize: 13,
    fontFamily: font.w600,
    color: colors.text,
  },
  tagsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginBottom: 12,
  },
  tag: {
    borderWidth: 1,
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  tagText: {
    fontSize: 11,
    fontFamily: font.w500,
  },
  applyBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    borderRadius: 12,
    paddingVertical: 11,
    minHeight: 44,
  },
  applyBtnDone: {
    backgroundColor: colors.successText,
  },
  applyText: {
    fontSize: 14,
    fontFamily: font.w700,
    color: '#fff',
  },
});
