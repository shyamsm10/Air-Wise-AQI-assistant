import { motion } from 'framer-motion'

// Figma Smart Animate inspired spring & cubic-bezier presets.
export const FIGMA_EASE = [0.22, 1, 0.36, 1]

export const SMART_SPRING = {
  type: 'spring',
  stiffness: 340,
  damping: 32,
  mass: 0.85,
}

export const GENTLE_SPRING = {
  type: 'spring',
  stiffness: 220,
  damping: 26,
  mass: 0.9,
}

export function StaggerGroup({ children, className = '', delay = 0 }) {
  return (
    <motion.div
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, amount: 0.12 }}
      variants={{
        hidden: {},
        visible: {
          transition: {
            staggerChildren: 0.06,
            delayChildren: delay,
          },
        },
      }}
    >
      {children}
    </motion.div>
  )
}

export function StaggerItem({ children, className = '' }) {
  return (
    <motion.div
      className={className}
      variants={{
        hidden: { opacity: 0, y: 14 },
        visible: {
          opacity: 1,
          y: 0,
          transition: { duration: 0.42, ease: FIGMA_EASE },
        },
      }}
    >
      {children}
    </motion.div>
  )
}

export function AtmosphericCard({ children, className = '', onClick, type = 'button', ...props }) {
  if (onClick) {
    return (
      <motion.button
        type={type}
        onClick={onClick}
        whileHover={{ y: -3, transition: SMART_SPRING }}
        whileTap={{ scale: 0.988, transition: SMART_SPRING }}
        className={className}
        {...props}
      >
        {children}
      </motion.button>
    )
  }

  return (
    <motion.div
      whileHover={{ y: -2, transition: SMART_SPRING }}
      className={className}
      {...props}
    >
      {children}
    </motion.div>
  )
}

export function AmbientMistBackdrop() {
  return (
    <div className="absolute inset-0 overflow-hidden pointer-events-none" aria-hidden="true">
      <motion.div
        animate={{
          x: [0, 26, -16, 0],
          y: [0, -14, 10, 0],
          scale: [1, 1.05, 0.97, 1],
        }}
        transition={{
          duration: 16,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="absolute -top-36 left-1/2 -translate-x-1/2 w-[740px] h-[360px] bg-gradient-to-b from-secondary-container/45 via-surface-container-low to-transparent blur-3xl rounded-full"
      />
      <motion.div
        animate={{
          x: [0, -24, 14, 0],
          y: [0, 16, -10, 0],
        }}
        transition={{
          duration: 20,
          repeat: Infinity,
          ease: 'easeInOut',
        }}
        className="hidden md:block absolute top-16 right-[10%] w-72 h-72 bg-primary-fixed/20 blur-3xl rounded-full"
      />
    </div>
  )
}
