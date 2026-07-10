module.exports = (sequelize, DataTypes) => {
  const TokenRevocado = sequelize.define('TokenRevocado', {
    // Hash SHA-256 del JWT (no se guarda el token en texto plano).
    token_hash: {
      type: DataTypes.CHAR(64),
      primaryKey: true,
    },
    expira_en: {
      type: DataTypes.DATE,
      allowNull: false,
    },
    revocado_en: {
      type: DataTypes.DATE,
      defaultValue: DataTypes.NOW,
    },
  }, {
    tableName: 'tokens_revocados',
    timestamps: false,
    indexes: [
      { fields: ['expira_en'] },
    ],
  });

  return TokenRevocado;
};
