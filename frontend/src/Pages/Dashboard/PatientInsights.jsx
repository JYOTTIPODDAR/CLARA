import { useEffect, useMemo, useState } from "react";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  Clock,
  Heart,
  MessageCircle,
  RefreshCw,
  TrendingUp,
} from "lucide-react";

import api from "../../services/api";

const COLORS = {
  primary: "#7256D8",
  purple: "#8B73E8",
  green: "#16A36A",
  orange: "#E69A42",
  red: "#E35D6A",
  blue: "#5595D8",
  text: "#29243D",
  muted: "#88839A",
  border: "#EEEAF5",
  background: "#FFFFFF",
};

const EMOTION_COLORS = {
  neutral: "#5595D8",
  happy: "#16A36A",
  sadness: "#5595D8",
  sad: "#5595D8",
  distress: "#E35D6A",
  confusion: "#E69A42",
  urgent_concern: "#C94C5C",
};

function Panel({ children, style = {}, id }) {
  return (
    <section
      id={id}
      style={{
        background: COLORS.background,
        border: `1px solid ${COLORS.border}`,
        borderRadius: "16px",
        padding: "22px",
        minWidth: 0,
        scrollMarginTop: "100px",
        ...style,
      }}
    >
      {children}
    </section>
  );
}

function SectionHeading({ title, subtitle, icon: Icon }) {
  return (
    <div style={{ marginBottom: "20px" }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "9px",
          marginBottom: "6px",
        }}
      >
        {Icon && (
          <Icon size={19} color={COLORS.primary} />
        )}

        <h2
          style={{
            margin: 0,
            fontSize: "18px",
            fontWeight: 700,
            color: COLORS.text,
          }}
        >
          {title}
        </h2>
      </div>

      {subtitle && (
        <p
          style={{
            margin: 0,
            color: COLORS.muted,
            fontSize: "13px",
            lineHeight: 1.5,
          }}
        >
          {subtitle}
        </p>
      )}
    </div>
  );
}

function formatDate(dateValue) {
  if (!dateValue) return "Date unavailable";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatTime(dateValue) {
  if (!dateValue) return "—";

  const date = new Date(dateValue);

  if (Number.isNaN(date.getTime())) {
    return "—";
  }

  return date.toLocaleTimeString("en-IN", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function normalizeEmotion(emotion) {
  if (!emotion) return "neutral";

  return String(emotion).toLowerCase().replaceAll(" ", "_");
}

function getEmotionColor(emotion) {
  return EMOTION_COLORS[normalizeEmotion(emotion)] || COLORS.purple;
}

function getEmotionLabel(emotion) {
  if (!emotion) return "Neutral";

  return String(emotion)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function getActivityDate(activity) {
  return (
    activity.activity_date ||
    activity.date ||
    activity.created_at ||
    null
  );
}

function isToday(dateValue) {
  if (!dateValue) return false;

  const date = new Date(dateValue);
  const today = new Date();

  return (
    date.getFullYear() === today.getFullYear() &&
    date.getMonth() === today.getMonth() &&
    date.getDate() === today.getDate()
  );
}

function StatCard({ title, value, subtitle, icon: Icon, color }) {
  return (
    <div
      style={{
        padding: "18px",
        border: `1px solid ${COLORS.border}`,
        borderRadius: "14px",
        background: "#FFFFFF",
        minWidth: 0,
      }}
    >
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "10px",
          marginBottom: "15px",
        }}
      >
        <span
          style={{
            color: COLORS.muted,
            fontSize: "13px",
            fontWeight: 500,
          }}
        >
          {title}
        </span>

        <span
          style={{
            width: "36px",
            height: "36px",
            borderRadius: "11px",
            background: `${color}18`,
            display: "grid",
            placeItems: "center",
            flexShrink: 0,
          }}
        >
          <Icon size={18} color={color} />
        </span>
      </div>

      <div
        style={{
          color: COLORS.text,
          fontSize: "27px",
          fontWeight: 750,
          lineHeight: 1.2,
        }}
      >
        {value}
      </div>

      <p
        style={{
          margin: "7px 0 0",
          color: COLORS.muted,
          fontSize: "12px",
        }}
      >
        {subtitle}
      </p>
    </div>
  );
}

function EmptyState({ message }) {
  return (
    <div
      style={{
        padding: "25px 12px",
        textAlign: "center",
        color: COLORS.muted,
        fontSize: "13px",
      }}
    >
      {message}
    </div>
  );
}

function LoadingState() {
  return (
    <div
      style={{
        padding: "30px",
        textAlign: "center",
        color: COLORS.muted,
        fontSize: "14px",
      }}
    >
      Loading patient insights...
    </div>
  );
}

export default function PatientInsights({ patientId }) {
  const [moodData, setMoodData] = useState(null);
  const [activities, setActivities] = useState([]);

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");

  async function loadInsights(showRefresh = false) {
    if (!patientId) {
      setError("Patient ID is missing.");
      setLoading(false);
      return;
    }

    if (showRefresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setError("");

    try {
      const [moodResult, activityResult] = await Promise.allSettled([
        api.get(
          `/patients/${patientId}/emotion-analytics?days=30&period=daily`
        ),
        api.get(`/patients/${patientId}/schedule`),
      ]);

      if (moodResult.status === "fulfilled") {
        setMoodData(moodResult.value);
      } else {
        setMoodData(null);
      }

      if (activityResult.status === "fulfilled") {
        const result = activityResult.value;

        setActivities(
          Array.isArray(result)
            ? result
            : Array.isArray(result?.activities)
              ? result.activities
              : []
        );
      } else {
        setActivities([]);
      }

      if (
        moodResult.status === "rejected" &&
        activityResult.status === "rejected"
      ) {
        setError(
          "Unable to load mood and activity information. Please check the backend."
        );
      }
    } catch (err) {
      setError(err.message || "Unable to load patient insights.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }

  useEffect(() => {
    loadInsights();

    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [patientId]);

  const todayActivities = useMemo(() => {
    return activities.filter((activity) =>
      isToday(getActivityDate(activity))
    );
  }, [activities]);

  const completedToday = useMemo(() => {
    return todayActivities.filter(
      (activity) => activity.completed === true
    ).length;
  }, [todayActivities]);

  const pendingToday = todayActivities.length - completedToday;

  const completionPercentage =
    todayActivities.length > 0
      ? Math.round(
          (completedToday / todayActivities.length) * 100
        )
      : 0;

  const emotionDistribution = useMemo(() => {
    const distribution = moodData?.emotion_distribution;

    if (Array.isArray(distribution)) {
      return distribution;
    }

    if (distribution && typeof distribution === "object") {
      return Object.entries(distribution).map(([emotion, value]) => {
        if (typeof value === "number") {
          return {
            emotion,
            count: value,
            percentage:
              moodData?.total_records > 0
                ? Math.round(
                    (value / moodData.total_records) * 100
                  )
                : 0,
          };
        }

        return {
          emotion,
          count: value?.count || 0,
          percentage: value?.percentage || 0,
        };
      });
    }

    return [];
  }, [moodData]);

  const moodTrends = useMemo(() => {
    return Array.isArray(moodData?.mood_trends)
      ? moodData.mood_trends
      : [];
  }, [moodData]);

  const moodHistory = useMemo(() => {
    return Array.isArray(moodData?.history)
      ? [...moodData.history].reverse()
      : [];
  }, [moodData]);

  const latestEmotion =
    moodData?.latest_emotion ||
    moodHistory[moodHistory.length - 1]?.emotion ||
    null;

  const totalMoodRecords = moodData?.total_records || 0;

  if (loading) {
    return (
      <div style={{ marginTop: "25px" }}>
        <LoadingState />
      </div>
    );
  }

  return (
    <div
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "22px",
        marginTop: "25px",
        width: "100%",
      }}
    >
      {/* Header */}
      <div
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: "15px",
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2
            style={{
              margin: 0,
              color: COLORS.text,
              fontSize: "21px",
              fontWeight: 750,
            }}
          >
            Patient Insights
          </h2>

          <p
            style={{
              margin: "6px 0 0",
              color: COLORS.muted,
              fontSize: "13px",
            }}
          >
            Mood analytics and daily activity overview
          </p>
        </div>

        <button
          type="button"
          onClick={() => loadInsights(true)}
          disabled={refreshing}
          style={{
            display: "flex",
            alignItems: "center",
            gap: "8px",
            border: `1px solid ${COLORS.border}`,
            background: "#FFFFFF",
            color: COLORS.primary,
            borderRadius: "10px",
            padding: "9px 13px",
            cursor: refreshing ? "not-allowed" : "pointer",
            fontWeight: 600,
            fontSize: "13px",
          }}
        >
          <RefreshCw
            size={15}
            className={refreshing ? "patient-insights-spin" : ""}
          />
          Refresh
        </button>
      </div>

      {error && (
        <div
          style={{
            padding: "13px 15px",
            borderRadius: "10px",
            background: "#FFF1F1",
            color: "#B83E4A",
            fontSize: "13px",
          }}
        >
          {error}
        </div>
      )}

      {/* Overview Stats */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(170px, 1fr))",
          gap: "14px",
        }}
      >
        <StatCard
          title="Mood Records"
          value={totalMoodRecords}
          subtitle="Recorded emotion entries"
          icon={Heart}
          color={COLORS.primary}
        />

        <StatCard
          title="Latest Mood"
          value={latestEmotion ? getEmotionLabel(latestEmotion) : "—"}
          subtitle="Most recently recorded mood"
          icon={Activity}
          color={COLORS.orange}
        />

        <StatCard
          title="Today's Activities"
          value={todayActivities.length}
          subtitle="Scheduled for today"
          icon={CalendarDays}
          color={COLORS.blue}
        />

        <StatCard
          title="Completed Today"
          value={`${completedToday}/${todayActivities.length}`}
          subtitle={`${completionPercentage}% completion`}
          icon={CheckCircle2}
          color={COLORS.green}
        />
      </div>

      {/* Mood Analytics */}
      <Panel id="patient-mood">
        <SectionHeading
          title="Mood & Emotion Analytics"
          subtitle="Emotion patterns recorded during patient conversations"
          icon={Heart}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
            gap: "25px",
          }}
        >
          {/* Emotion Distribution */}
          <div>
            <h3
              style={{
                margin: "0 0 18px",
                fontSize: "14px",
                color: COLORS.text,
              }}
            >
              Emotion Distribution
            </h3>

            {emotionDistribution.length === 0 ? (
              <EmptyState message="No emotion records available yet." />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "17px",
                }}
              >
                {emotionDistribution.map((item, index) => {
                  const emotion =
                    item.emotion || item.name || "neutral";

                  const percentage = Math.min(
                    100,
                    Math.max(0, Number(item.percentage) || 0)
                  );

                  return (
                    <div key={`${emotion}-${index}`}>
                      <div
                        style={{
                          display: "flex",
                          justifyContent: "space-between",
                          gap: "10px",
                          marginBottom: "7px",
                          fontSize: "13px",
                        }}
                      >
                        <span
                          style={{
                            color: COLORS.text,
                            fontWeight: 600,
                          }}
                        >
                          {getEmotionLabel(emotion)}
                        </span>

                        <span style={{ color: COLORS.muted }}>
                          {item.count || 0} records · {percentage}%
                        </span>
                      </div>

                      <div
                        style={{
                          height: "9px",
                          borderRadius: "20px",
                          background: "#F0EDF6",
                          overflow: "hidden",
                        }}
                      >
                        <div
                          style={{
                            width: `${percentage}%`,
                            height: "100%",
                            borderRadius: "20px",
                            background: getEmotionColor(emotion),
                            transition: "width 0.3s ease",
                          }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Mood Trends */}
          <div>
            <h3
              style={{
                margin: "0 0 18px",
                fontSize: "14px",
                color: COLORS.text,
              }}
            >
              Daily Mood Trends
            </h3>

            {moodTrends.length === 0 ? (
              <EmptyState message="Mood trends will appear when emotion records are available." />
            ) : (
              <div
                style={{
                  display: "flex",
                  flexDirection: "column",
                  gap: "13px",
                }}
              >
                {moodTrends.slice(-7).map((item, index) => {
                  const total =
                    item.total ||
                    item.count ||
                    Object.values(item.emotions || {}).reduce(
                      (sum, value) => sum + Number(value || 0),
                      0
                    );

                  const date =
                    item.date ||
                    item.period ||
                    item.week ||
                    `Day ${index + 1}`;

                  return (
                    <div
                      key={`${date}-${index}`}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: "12px",
                        paddingBottom: "10px",
                        borderBottom: `1px solid ${COLORS.border}`,
                      }}
                    >
                      <span
                        style={{
                          color: COLORS.muted,
                          fontSize: "12px",
                        }}
                      >
                        {formatDate(date)}
                      </span>

                      <span
                        style={{
                          color: COLORS.text,
                          fontSize: "13px",
                          fontWeight: 650,
                        }}
                      >
                        {total} records
                      </span>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        <div
          style={{
            marginTop: "20px",
            padding: "12px",
            borderRadius: "10px",
            background: "#F8F6FD",
            color: COLORS.muted,
            fontSize: "12px",
            lineHeight: 1.6,
          }}
        >
          Mood insights are based on recorded conversation signals.
          They are informational and are not a clinical diagnosis.
        </div>
      </Panel>

      {/* Mood History */}
      <Panel>
        <SectionHeading
          title="Mood History"
          subtitle="Recently recorded emotion entries"
          icon={TrendingUp}
        />

        {moodHistory.length === 0 ? (
          <EmptyState message="No mood history available yet. Start a conversation with CLARA to record emotion signals." />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "12px",
            }}
          >
            {moodHistory.slice(-10).map((record, index) => {
              const emotion = record.emotion || "neutral";

              return (
                <div
                  key={record.id || `${record.created_at}-${index}`}
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: "12px",
                    padding: "12px",
                    border: `1px solid ${COLORS.border}`,
                    borderRadius: "11px",
                    flexWrap: "wrap",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      gap: "11px",
                    }}
                  >
                    <span
                      style={{
                        width: "10px",
                        height: "10px",
                        borderRadius: "50%",
                        background: getEmotionColor(emotion),
                      }}
                    />

                    <div>
                      <div
                        style={{
                          color: COLORS.text,
                          fontSize: "13px",
                          fontWeight: 650,
                        }}
                      >
                        {getEmotionLabel(emotion)}
                      </div>

                      <div
                        style={{
                          color: COLORS.muted,
                          fontSize: "11px",
                          marginTop: "4px",
                        }}
                      >
                        Source: {record.source || "Conversation"}
                      </div>
                    </div>
                  </div>

                  <div
                    style={{
                      color: COLORS.muted,
                      fontSize: "12px",
                    }}
                  >
                    {formatDate(record.created_at)} ·{" "}
                    {formatTime(record.created_at)}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>

      {/* Daily Report */}
      <Panel id="patient-daily-report">
        <SectionHeading
          title="Daily Activity Report"
          subtitle="Today's scheduled activities and completion status"
          icon={CalendarDays}
        />

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
            gap: "13px",
            marginBottom: "22px",
          }}
        >
          <div
            style={{
              background: "#F5F1FF",
              borderRadius: "12px",
              padding: "15px",
            }}
          >
            <div style={{ color: COLORS.muted, fontSize: "12px" }}>
              Total Activities
            </div>
            <div
              style={{
                color: COLORS.primary,
                fontSize: "25px",
                fontWeight: 750,
                marginTop: "7px",
              }}
            >
              {todayActivities.length}
            </div>
          </div>

          <div
            style={{
              background: "#EFFAF4",
              borderRadius: "12px",
              padding: "15px",
            }}
          >
            <div style={{ color: COLORS.muted, fontSize: "12px" }}>
              Completed
            </div>
            <div
              style={{
                color: COLORS.green,
                fontSize: "25px",
                fontWeight: 750,
                marginTop: "7px",
              }}
            >
              {completedToday}
            </div>
          </div>

          <div
            style={{
              background: "#FFF7EC",
              borderRadius: "12px",
              padding: "15px",
            }}
          >
            <div style={{ color: COLORS.muted, fontSize: "12px" }}>
              Pending
            </div>
            <div
              style={{
                color: COLORS.orange,
                fontSize: "25px",
                fontWeight: 750,
                marginTop: "7px",
              }}
            >
              {pendingToday}
            </div>
          </div>
        </div>

        {/* Completion Progress */}
        <div style={{ marginBottom: "22px" }}>
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              marginBottom: "8px",
              fontSize: "13px",
            }}
          >
            <span style={{ color: COLORS.text, fontWeight: 600 }}>
              Daily Completion
            </span>

            <span style={{ color: COLORS.green, fontWeight: 700 }}>
              {completionPercentage}%
            </span>
          </div>

          <div
            style={{
              height: "10px",
              background: "#F0EDF6",
              borderRadius: "20px",
              overflow: "hidden",
            }}
          >
            <div
              style={{
                width: `${completionPercentage}%`,
                height: "100%",
                background: COLORS.green,
                borderRadius: "20px",
                transition: "width 0.3s ease",
              }}
            />
          </div>
        </div>

        {/* Today's Activities */}
        <h3
          style={{
            margin: "0 0 13px",
            color: COLORS.text,
            fontSize: "14px",
          }}
        >
          Today's Activity List
        </h3>

        {todayActivities.length === 0 ? (
          <EmptyState message="No activities scheduled for today." />
        ) : (
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: "10px",
            }}
          >
            {todayActivities.map((activity) => (
              <div
                key={activity.id}
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: "12px",
                  border: `1px solid ${COLORS.border}`,
                  borderRadius: "11px",
                  padding: "13px",
                  flexWrap: "wrap",
                }}
              >
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: "10px",
                    minWidth: 0,
                  }}
                >
                  <span
                    style={{
                      width: "35px",
                      height: "35px",
                      display: "grid",
                      placeItems: "center",
                      borderRadius: "10px",
                      background: activity.completed
                        ? "#EFFAF4"
                        : "#FFF7EC",
                      flexShrink: 0,
                    }}
                  >
                    {activity.completed ? (
                      <CheckCircle2
                        size={18}
                        color={COLORS.green}
                      />
                    ) : (
                      <Clock size={18} color={COLORS.orange} />
                    )}
                  </span>

                  <div style={{ minWidth: 0 }}>
                    <div
                      style={{
                        color: COLORS.text,
                        fontWeight: 650,
                        fontSize: "13px",
                      }}
                    >
                      {activity.title || "Untitled Activity"}
                    </div>

                    <div
                      style={{
                        color: COLORS.muted,
                        fontSize: "11px",
                        marginTop: "4px",
                      }}
                    >
                      {activity.activity_time ||
                        activity.time ||
                        "Time not specified"}
                      {activity.activity_type
                        ? ` · ${activity.activity_type}`
                        : ""}
                    </div>
                  </div>
                </div>

                <span
                  style={{
                    color: activity.completed
                      ? COLORS.green
                      : COLORS.orange,
                    background: activity.completed
                      ? "#EFFAF4"
                      : "#FFF7EC",
                    padding: "6px 10px",
                    borderRadius: "20px",
                    fontSize: "11px",
                    fontWeight: 650,
                  }}
                >
                  {activity.completed ? "Completed" : "Pending"}
                </span>
              </div>
            ))}
          </div>
        )}
      </Panel>

      {/* Activity Trends */}
      <Panel>
        <SectionHeading
          title="Activity Overview"
          subtitle="Overall scheduled activity completion"
          icon={Activity}
        />

        {activities.length === 0 ? (
          <EmptyState message="No activity records available yet." />
        ) : (
          <>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))",
                gap: "13px",
              }}
            >
              <StatCard
                title="Total Activities"
                value={activities.length}
                subtitle="All scheduled activities"
                icon={CalendarDays}
                color={COLORS.blue}
              />

              <StatCard
                title="Completed"
                value={
                  activities.filter((item) => item.completed).length
                }
                subtitle="Marked as completed"
                icon={CheckCircle2}
                color={COLORS.green}
              />

              <StatCard
                title="Pending"
                value={
                  activities.filter((item) => !item.completed).length
                }
                subtitle="Not yet completed"
                icon={Clock}
                color={COLORS.orange}
              />
            </div>

            <p
              style={{
                margin: "15px 0 0",
                color: COLORS.muted,
                fontSize: "12px",
                lineHeight: 1.5,
              }}
            >
              Activity completion is based on the current status saved in
              the schedule. Historical completion timestamps are not
              available in the current schedule data.
            </p>
          </>
        )}
      </Panel>
    </div>
  );
}